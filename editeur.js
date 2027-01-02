// Orbite — niveaux perso et éditeur
// Les joueurs créent leurs propres niveaux (vierges, au hasard ou à partir d'un niveau officiel), les partagent par un
// message extraterrestre à copier-coller (sans la solution), puis peuvent envoyer la solution plus tard.
// Éditeur pensé pour le doigt : carte déplaçable et zoomable, astres glissés, poignées de taille, appui long = menu
// de l'astre (ou « ajouter ici » dans le vide), double appui = cadrer, panneau du bas qu'on tire vers le haut ou le bas,
// annuler / rétablir, solveur intégré (gaz, chrono, solution conseillée) et test.

const BODY_TYPES = ['terre', 'lune', 'mars', 'mercure', 'venus', 'jupiter', 'saturne', 'uranus', 'neptune', 'perso', 'soleil'];
const TYPE_LABEL = { terre: 'Terre', lune: 'Lune', mars: 'Mars', mercure: 'Mercure', venus: 'Vénus', jupiter: 'Jupiter', saturne: 'Saturne', uranus: 'Uranus', neptune: 'Neptune', perso: 'Personnalisée', soleil: 'Étoile' };
const TYPE_COL = { terre: '#3d7bd9', lune: '#a5a5a5', mars: '#c1502e', mercure: '#8d8478', venus: '#d9b26a', jupiter: '#c99a6b', saturne: '#d8c08a', uranus: '#8fd3d9', neptune: '#3f6fd8', perso: '#8a7fd0', soleil: '#ffcc55' }; // aperçus
const STYLES = { roche: 'Rocheuse', gaz: 'Gazeuse', ocean: 'Océan', glace: 'Glace', dune: 'Dunes', rouille: 'Désert rouge', cite: 'Cité-monde', cendre: 'Volcanique', jungle: 'Jungle', cristal: 'Cristal', geante: 'Géante gazeuse' };

const ED = { radOpen: -1, levels: [], cur: 0, sel: null, tab: 'astre', drag: null, solve: null, showHint: true, hintCache: null, top: 0,
  mapBottom: 0, view: null, sheet: 'mid', sheetH: 0, ptrs: new Map(), pinch: null, page: { body: 'look', cru: 'cruBase', niveau: 'lvBase' }, scr: {}, strip: {}, hist: null, lastTap: null };

// ===== Styles et éléments =====
(function injectStyle() {
  const st = document.createElement('style');
  st.textContent = `
  .ed{position:fixed;left:0;right:0;z-index:10;color:#fff;font:14px/1.35 system-ui,-apple-system,sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation}
  .ed *{box-sizing:border-box}
  .tutoTrack::-webkit-scrollbar{display:none}
  #edTop{top:0;padding:calc(env(safe-area-inset-top) + 6px) 8px 6px;display:flex;gap:6px;align-items:center;background:rgba(0,0,0,.88);border-bottom:1px solid rgba(255,255,255,.12)}
  #edTop .ic{width:44px;flex:none;padding:0;font-size:20px}
  #edTop .ttl{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:6px;background:none;border-color:transparent;font-size:16px}
  #edTop .ttl span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #edTop .ttl i{font-style:normal;opacity:.6;font-size:12px}
  #edTop button:disabled{opacity:.3}
  #edPanel{bottom:0;background:#0f0f12;border-top:1px solid rgba(255,255,255,.16);border-radius:18px 18px 0 0;display:flex;flex-direction:column;padding-bottom:env(safe-area-inset-bottom);box-shadow:0 -8px 24px rgba(0,0,0,.5);transition:height .24s cubic-bezier(.2,.8,.2,1)}
  #edPanel.drag{transition:none}
  .edHead{touch-action:none;flex:none}
  .edGrip{height:20px;display:flex;align-items:center;justify-content:center;cursor:grab}
  .edGrip i{width:42px;height:5px;border-radius:3px;background:rgba(255,255,255,.35)}
  .ed button,.ed select,.ed input{font:inherit;color:#fff;background:#1c1c20;border:1px solid rgba(255,255,255,.22);border-radius:10px;min-height:44px;padding:0 12px}
  .ed input[type=color]{width:52px;flex:none;padding:4px}
  .ed input[type=checkbox]{width:24px;height:24px;min-height:0;accent-color:#fff;flex:none}
  .ed button{cursor:pointer;font-weight:600}
  .ed button.pri{background:#fff;color:#000;border-color:#fff}
  .ed button:disabled{opacity:.35}
  .ed button.dan{color:#ff6b61;border-color:rgba(255,107,97,.45)}
  .ed select{flex:1;min-width:0}
  .ed input[type=range]{flex:1;min-width:0;margin:0;padding:0;min-height:0;accent-color:#fff;background:none;border:0;height:40px;-webkit-appearance:none;appearance:none}
  .ed input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(90deg,#44444a var(--a,0%),#fff var(--a,0%),#fff var(--b,0%),#44444a var(--b,0%))}
  .ed input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-11px;border-radius:14px;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.6)}
  .ed input[type=range]::-moz-range-thumb{width:28px;height:28px;border-radius:14px;background:#fff;border:0}
  .ed input[type=text],.ed input[type=number]{flex:1;min-width:0;font-size:16px} /* (16 px : sinon l'iPhone zoome) */
  .edTabs{display:flex;padding:0 6px}
  .edTabs button{flex:1;border:0;border-radius:10px;background:none;color:rgba(255,255,255,.5);min-height:42px;padding:0 4px;font-size:14px}
  .edTabs button.on{color:#000;background:#fff}
  .edBody{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 12px 20px;display:flex;flex-direction:column;gap:8px;overscroll-behavior:contain}
  .edBody>*{flex-shrink:0}
  .row{display:flex;gap:8px;align-items:center}
  .row.wrap{flex-wrap:wrap}.row.wrap>button{flex:1 1 auto}
  .row>label{width:86px;flex:none;color:rgba(255,255,255,.72);font-size:13px}
  .val{width:66px;flex:none;text-align:right;font-variant-numeric:tabular-nums;font-size:13px}
  .hint{color:rgba(255,255,255,.55);font-size:12.5px;line-height:1.4}
  .edSub{flex:none;display:flex;flex-direction:column;gap:6px;padding:8px 12px 0}
  .edSub:empty{display:none}
  .edSub.sep{padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,.1)}
  .strip{display:flex;gap:6px;overflow-x:auto;flex:none;margin:0 -12px;padding:0 12px;overscroll-behavior-x:contain;scrollbar-width:none;touch-action:pan-x}
  .strip::-webkit-scrollbar{display:none}
  .strip button{flex:1 0 58px;min-height:48px;padding:4px 5px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:10.5px;line-height:1.1;font-weight:600;color:rgba(255,255,255,.65);background:#17171b;border-color:rgba(255,255,255,.1);white-space:nowrap;transition:transform .12s,background .15s}
  .strip button b{font-size:18px;line-height:1.1;font-weight:400}
  .strip button.on{background:#fff;color:#000;border-color:#fff}
  .strip button:active{transform:scale(.93)}
  .edBody .strip{touch-action:pan-x pan-y}
  .strip canvas,.selHead canvas,.bitem canvas{position:static;inset:auto;width:30px;height:30px;flex:none;touch-action:auto;pointer-events:none}
  .strip.pick button{flex:0 0 66px;min-height:62px}
  .edBody.in>*{animation:edIn .18s ease-out}
  @keyframes edIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  .step.new{animation:edNew 1s ease-out}
  @keyframes edNew{0%,40%{border-color:#ffd60a;background:rgba(255,214,10,.16)}100%{background:none}}
  .pgNote{display:flex;gap:8px;align-items:baseline;font-weight:700}
  .pgNote small{font-weight:400;color:rgba(255,255,255,.5);font-size:12px}
  .sl{display:flex;flex-direction:column}
  .slT{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:rgba(255,255,255,.72)}
  .slT b{color:#fff;font-variant-numeric:tabular-nums;transition:color .15s}
  .sl.on .slT b{color:#ffd60a}
  .slC{display:flex;align-items:center;gap:4px}
  .slC button{width:42px;min-height:38px;padding:0;flex:none;font-size:20px;line-height:1;background:#17171b;border-color:rgba(255,255,255,.12);touch-action:manipulation;-webkit-touch-callout:none}
  .slC button:active{background:#33333a}
  .slG{flex:1;min-width:0;display:flex;touch-action:pan-y;cursor:grab;padding:0 6px}
  .slG input{pointer-events:none}
  .ed .sl.on input[type=range]::-webkit-slider-thumb{box-shadow:0 0 0 7px rgba(255,214,10,.28);background:#ffd60a}
  .tog{cursor:pointer;min-height:44px}
  .tog>span:first-child{width:104px;flex:none;color:rgba(255,255,255,.85);font-size:13.5px;font-weight:600}
  .tog>.hint{flex:1}
  .ed .tog input[type=checkbox]{-webkit-appearance:none;appearance:none;order:3;width:48px;height:28px;border-radius:14px;margin:0;padding:0;position:relative;background:#3a3a40;border:0;transition:background .18s}
  .ed .tog input[type=checkbox]::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:11px;background:#fff;transition:transform .18s}
  .ed .tog input[type=checkbox]:checked{background:#30d158}
  .ed .tog input[type=checkbox]:checked::after{transform:translateX(20px)}
  .selHead{display:flex;align-items:center;gap:6px}
  .selHead>div{flex:1;min-width:0}
  .selHead>div b,.selHead>div span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .selHead>button{width:40px;min-height:40px;padding:0;flex:none;font-size:20px;line-height:1}
  .selHead .dot{width:30px;height:30px;border-radius:15px;flex:none;border:1px solid rgba(255,255,255,.3)}
  .selHead b{font-size:16px}
  .selHead span{color:rgba(255,255,255,.5);font-size:12.5px}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
  .tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:72px!important;padding:6px!important;font-size:13px}
  .tile b{font-size:24px;line-height:1}
  .blist{display:flex;flex-direction:column;gap:6px}
  .bitem{display:flex;align-items:center;gap:10px;text-align:left;justify-content:flex-start}
  .bitem .dot{width:18px;height:18px;border-radius:9px;flex:none}
  .bitem small{margin-left:auto;color:rgba(255,255,255,.45);font-weight:400}
  .step{display:flex;gap:6px;align-items:center;padding:6px 8px;border:1px solid rgba(255,255,255,.14);border-radius:12px}
  .step.on{border-color:#ffd60a}
  .step b{width:20px;flex:none;text-align:center}
  .step .t{flex:1;min-width:0}
  .step button{min-height:40px;padding:0 10px}
  .sub{margin:-2px 0 2px 26px;display:flex;flex-direction:column;gap:5px;border-left:2px solid rgba(255,255,255,.12);padding-left:8px}
  .rad{display:flex;gap:6px;align-items:center;text-align:left;width:100%;background:#16161b;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:6px 8px;min-height:40px;color:#fff;font:inherit}
  .rad .rt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.85}
  .rad small,.ev small{opacity:.6;flex:none}
  .radE{display:flex;flex-wrap:wrap;gap:6px;background:#16161b;border:1px solid #9ad8ff55;border-radius:10px;padding:8px}
  .ev{display:flex;gap:6px;align-items:center;font-size:14px;opacity:.85;background:none;border:0;color:#fff;text-align:left;padding:4px 2px;min-height:32px}
  .addR{align-self:flex-start;min-height:34px;padding:0 10px;font-size:14px;opacity:.85}
  .card{border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px;background:rgba(255,255,255,.03)}
  .bar{height:8px;border-radius:4px;background:#2a2a2e;overflow:hidden}.bar i{display:block;height:100%;background:#fff;width:0}
  .ok{color:#30d158}.ko{color:#ff6b61}
  #edCenter{position:fixed;z-index:9;right:10px;left:auto;display:flex;flex-direction:column;gap:8px;align-items:flex-end;background:none;border:0;transition:opacity .15s}
  #edCenter button{width:50px;min-height:50px;padding:0;border-radius:25px;background:rgba(20,20,24,.9);font-size:22px;display:flex;align-items:center;justify-content:center}
  #edCenter .edStab{padding:5px 10px;border-radius:14px;font-size:11px;font-weight:700;text-align:center;cursor:pointer;border:1px solid rgba(255,255,255,.25)}
  #edCenter .edStab.ok{background:rgba(40,120,70,.92);color:#fff}
  #edCenter .edStab.ko{background:rgba(190,90,20,.94);color:#fff}
  #edToast{position:fixed;z-index:30;left:50%;transform:translateX(-50%);max-width:86vw;padding:9px 14px;border-radius:12px;background:rgba(20,20,24,.96);color:#fff;font:13px/1.35 system-ui,-apple-system,sans-serif;border:1px solid rgba(255,255,255,.2);pointer-events:none;text-align:center}
  .pop{position:fixed;inset:0;z-index:25}
  .pop .menu{position:fixed;min-width:210px;max-width:min(300px,92vw);background:#1c1c21;border:1px solid rgba(255,255,255,.18);border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.6);padding:6px;display:flex;flex-direction:column;gap:2px;max-height:70vh;overflow-y:auto;font:15px system-ui,-apple-system,sans-serif;color:#fff;animation:popIn .14s ease-out}
  @keyframes popIn{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}
  .pop .menu .mt{padding:8px 10px 6px;color:rgba(255,255,255,.5);font-size:12.5px;font-weight:600}
  .pop .menu button{display:flex;align-items:center;gap:12px;text-align:left;background:none;border:0;border-radius:10px;min-height:46px;padding:0 10px;color:#fff;font:inherit;font-weight:500}
  .pop .menu button:active{background:rgba(255,255,255,.1)}
  .pop .menu button i{font-style:normal;width:24px;text-align:center;font-size:18px}
  .pop .menu button.dan{color:#ff6b61}
  .pop .menu hr{border:0;border-top:1px solid rgba(255,255,255,.1);margin:4px 6px}
  .modal,.modal *{touch-action:manipulation} /* pas de zoom au double appui dans les fenêtres (coller un défi, une sauvegarde…) */
  .modal{position:fixed;inset:0;z-index:20;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 20px) 20px calc(env(safe-area-inset-bottom) + 20px)}
  .modal .box{background:#141417;border:1px solid rgba(255,255,255,.2);border-radius:18px;padding:18px;width:min(100%,360px);display:flex;flex-direction:column;gap:12px;color:#fff;font:15px system-ui,-apple-system,sans-serif;box-sizing:border-box;max-height:100%;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch}
  .modal .box > *{flex-shrink:0}
  .modal h3{margin:0;font-size:19px}
  .modal .sub{margin:-6px 0 0;color:rgba(255,255,255,.6);font-size:13.5px;line-height:1.4}
  .modal input,.modal button,.modal textarea{font:inherit;color:#fff;background:#1c1c20;border:1px solid rgba(255,255,255,.25);border-radius:12px;min-height:46px;padding:0 12px}
  .modal button{font-weight:600}
  .modal textarea{min-height:140px;padding:10px;font:16px ui-monospace,monospace} /* 16 px : sinon l'iPhone zoome en touchant le champ */
  .modal input{font-size:16px}
  .modal button.pri{background:#fff;color:#000;border-color:#fff}
  .modal button.dan{color:#ff6b61;border-color:rgba(255,107,97,.45)}
  .modal .opt{display:flex;align-items:center;gap:12px;text-align:left;min-height:62px;padding:8px 12px}
  .modal .opt b{display:block;font-size:15px}
  .modal .opt small{display:block;color:rgba(255,255,255,.55);font-weight:400;font-size:12.5px;margin-top:2px}
  .modal .opt i{font-style:normal;font-size:24px;width:30px;text-align:center;flex:none}
  .modal .opt.pri small{color:rgba(0,0,0,.6)}
  .menu{display:flex;flex-direction:column;gap:8px}
  #persoScr .lv{display:flex;gap:12px;align-items:center;padding:10px;border:1px solid rgba(255,255,255,.13);border-radius:16px;background:rgba(20,20,24,.75)}
  #persoScr .lv canvas{position:static;inset:auto;touch-action:auto;width:64px;height:96px;border-radius:10px;flex:none;background:#050507;border:1px solid rgba(255,255,255,.1)}
  #persoScr .lv .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
  #persoScr .lv .tx b{font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #persoScr .lv .tx small{color:rgba(255,255,255,.55);font-size:12.5px}
  #persoScr .lv .bt{display:flex;flex-direction:column;gap:6px;flex:none}
  #persoScr .lv .bt button{min-height:40px;padding:0 14px}
  #persoScr h4{margin:14px 2px 0;font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:rgba(255,255,255,.55)}
  `;
  document.head.appendChild(st);
})();

const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else n[k] = v;
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(c));
  return n;
};

function modal(build) {
  const m = el('div', { class: 'modal' }), box = el('div', { class: 'box' });
  m.append(box);
  const close = () => m.remove();
  build(box, close);
  m.addEventListener('pointerdown', e => { if (e.target === m) close(); });
  { // tirer la fenêtre vers le bas (depuis le haut de son contenu) la ferme : elle glisse vers le bas ; pas assez tirée, elle remonte
    let sy = null, sx = 0, dy = 0, on = false;
    box.addEventListener('touchstart', e => {
      sy = null; if (e.touches.length !== 1) return;
      for (let n = e.target; n && n !== box; n = n.parentElement) if (getComputedStyle(n).touchAction === 'none') return; // curseurs : pas de glissé
      sy = e.touches[0].clientY; sx = e.touches[0].clientX; dy = 0; on = false;
    }, { passive: true });
    box.addEventListener('touchmove', e => {
      if (sy === null) return;
      const t = e.touches[0], d = t.clientY - sy;
      if (!on) {
        if (box.scrollTop <= 0 && d > 8 && d > Math.abs(t.clientX - sx)) { on = true; sy = t.clientY; box.style.transition = m.style.transition = 'none'; }
        else if (Math.abs(d) > 8 || Math.abs(t.clientX - sx) > 8) { sy = null; return; } // défilement normal du contenu
      }
      if (on) { e.preventDefault(); dy = Math.max(0, t.clientY - sy); box.style.transform = `translateY(${dy}px)`; m.style.background = `rgba(0,0,0,${0.75 * (1 - Math.min(1, dy / 500))})`; }
    }, { passive: false });
    const end = () => {
      if (sy === null || !on) { sy = null; return; }
      sy = null; on = false;
      if (dy > 90) { box.style.transition = 'transform .22s ease-in'; m.style.transition = 'background .22s'; box.style.transform = `translateY(${innerHeight}px)`; m.style.background = 'rgba(0,0,0,0)'; setTimeout(close, 220); }
      else { box.style.transition = 'transform .2s ease-out'; m.style.transition = 'background .2s'; box.style.transform = ''; m.style.background = ''; }
    };
    box.addEventListener('touchend', end); box.addEventListener('touchcancel', end);
  }
  document.body.append(m);
  return close;
}
// fenêtre de choix : options [icône, titre, sous-titre, action, classe]
function choiceBox(title, sub, opts, cancel = 'Annuler') {
  modal((box, close) => {
    box.append(...[el('h3', {}, title), sub ? el('p', { class: 'sub' }, sub) : null].filter(Boolean),
      ...opts.filter(Boolean).map(([ic, t, s, fn, cls]) => el('button', { class: 'opt ' + (cls || ''), onclick: () => { close(); fn(); } }, el('i', {}, ic), el('span', {}, el('b', {}, t), s ? el('small', {}, s) : null))),
      el('button', { onclick: close }, cancel));
  });
}
// petit menu près du doigt : items [icône, libellé, action, classe] ; '-' = séparateur
function popMenu(x, y, title, items) {
  document.querySelector('.pop')?.remove();
  const ov = el('div', { class: 'pop' }), menu = el('div', { class: 'menu' });
  const close = () => ov.remove();
  if (title) menu.append(el('div', { class: 'mt' }, title));
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { menu.append(el('hr')); continue; }
    const [ic, t, fn, cls] = it;
    menu.append(el('button', { class: cls || '', onclick: () => { close(); fn(); } }, el('i', {}, ic), t));
  }
  ov.append(menu); document.body.append(ov);
  ov.addEventListener('pointerdown', e => { if (e.target === ov) { e.preventDefault(); close(); } });
  const mw = menu.offsetWidth, mh = menu.offsetHeight, m = 10; // (offset* : sans l'effet d'apparition)
  menu.style.left = Math.max(m, Math.min(innerWidth - mw - m, x - mw / 2)) + 'px';
  menu.style.top = Math.max(safeTop + m, Math.min(innerHeight - mh - m - safeBot, y + 14)) + 'px';
  try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
  return close;
}
function edToast(t, ms = 2200) {
  document.getElementById('edToast')?.remove();
  const n = el('div', { id: 'edToast' }, t); n.style.top = (ED.top + 10) + 'px'; document.body.append(n);
  clearTimeout(edToast.t); edToast.t = setTimeout(() => n.remove(), ms);
}

// ===== Accès =====
function openEditorLogin() { openPerso(); } // (bouton de l'accueil)

function openEditor(idx) {
  ED.levels = persoList('mine');
  if (!ED.levels.length) { chooseTemplate(); return; }
  ED.cur = Math.max(0, Math.min(idx ?? ED.cur, ED.levels.length - 1));
  const back = ED.left && ED.left.id === ED.cur + '|' + ED.levels[ED.cur].name ? ED.left : null; // le même niveau que la dernière fois : on le retrouve comme on l'a laissé
  ED.sel = null; if (!back) { ED.tab = 'astre'; ED.sheet = 'mid'; ED.scr = {}; } ED.view = null;
  testMode = false; playCtx = null; cancelJobs();
  screen = 'editor'; edClean();
  ED.levels.forEach(l => fixLevel(l, true));
  buildUI();
  selectLevel(ED.cur);
  if (back) { if (back.sel && selValid(EL(), back.sel)) ED.sel = back.sel; if (back.view) { ED.view = back.view; setView(back.view.scale, back.view.ox, back.view.oy); } edSee(); edTextures(); renderPanel(); }
}

// la carte ne doit rien garder de ce qui tournait avant (niveau officiel, décor de l'accueil, « Vers l'infini », essai) : ni l'apparence
// de ses astres, ni ses débris, ni ses anneaux et ceintures entamés, ni ses étoiles
function edClean() {
  homeBg = false; infMode = infEnd = false; curLook = null; visCache = []; skyLight = null; wt = 0; launched = false; B = []; selPlanet = -1;
  particles = []; sparks = []; shocks = []; flashes = []; wrecks = []; bigBlobs = []; flyRocks = []; ringHoles = {}; beltGone = {}; contactGlow = {}; texQCur = {};
  infCru = []; infLasers = []; infSaws = []; infCruFx = []; infWreckAdd = []; infMelt = []; view = { z: 1, px: 0, py: 0 };
  edDrop();
}
// oublie tout geste en cours (doigts posés, glissé, appui long, menu ouvert) : ils visaient peut-être un élément qui n'existe plus
function edDrop() { ED.ptrs.clear(); ED.pinch = null; ED.drag = null; ED.lastTap = null; clearTimeout(ED.lp); cancelAnimationFrame(edGlide.t); ED.sliding = ED.reRender = false; document.querySelector('.pop')?.remove(); }
// un champ de texte encore ouvert valide sa saisie avant que le panneau change
function edBlur() { const a = document.activeElement; if (a && a.closest && a.closest('#edPanel') && /INPUT|SELECT/.test(a.tagName)) a.blur(); }

// remet le niveau d'équerre après chaque modification : tout ce qui visait un astre ou un croiseur disparu (ou devenu étoile) part avec lui ;
// renvoie le nombre d'objectifs retirés
const ED_MAX = { planets: 30, steps: 10, belts: 10 };
const MAP_H = [2000, 4000, 6000, 8000], INTRO_LEN = 400, EV_MAX = 10; // hauteurs de carte possibles ; texte d'ouverture ; événements
const STAR_KEYS = ['temp', 'lum', 'dz', 'az', 'ez'], SOLID_KEYS = ['loose', 'core', 'coreR', 'crust', 'flow', 'roll', 'tint', 'shade', 'color', 'style'];
function stepOk(Lv, s) {
  if (s.type === 'zone') return [s.x, s.y, s.r].every(Number.isFinite);
  if (s.type === 'hold' || s.type === 'speed') return true;
  if (s.type === 'cru') return s.c === undefined ? (Lv.cru || []).length > 0 : !!(Lv.cru && Lv.cru[s.c]);
  if (s.type === 'graze' && s.c !== undefined) return !!(Lv.cru && Lv.cru[s.c]); // frôler un croiseur
  const p = Lv.planets[s.p]; if (!p) return false;
  return s.type === 'feed' ? !!p.star : s.type === 'orbit' || s.type === 'graze' ? true : !p.star;
}
function fixLevel(Lv, opening) {
  if (opening) { // niveau abîmé par une ancienne version : morceaux d'un essai restés dans le niveau, aspect brûlé par un laser, références perdues
    if (!Array.isArray(Lv.planets) || !Lv.planets.length) Object.assign(Lv, newLevel(), { name: Lv.name || 'Sans nom' });
    if (!Array.isArray(Lv.steps)) Lv.steps = [];
    if (!Lv.start) Lv.start = { p: 0, a: -1.5708 };
    if (Lv.planets.some(p => p.frag)) Lv.planets = Lv.planets.filter(p => !p.frag);
    for (const p of Lv.planets) { if (p.skin === 'cendre' && p.pal && p.pal[0] === '#2b2826') { delete p.skin; delete p.pal; } if (!Number.isFinite(p.x)) p.x = 500; if (!Number.isFinite(p.y)) p.y = 1000; if (!(p.r > 0)) p.r = 60; }
  }
  const P = Lv.planets;
  P.forEach((p, i) => { if (!p.orbit) return; let k = i, n = 0; while (P[k] && P[k].orbit && n++ < 20) k = P[k].orbit.p; if (!P[k] || n >= 20) { delete p.orbit; return; } }); // (orbite sans centre, ou en boucle)
  for (const p of P) for (const k of p.star ? SOLID_KEYS : STAR_KEYS) if (p[k] !== undefined) delete p[k];
  if (!P.some((p, i) => startOk(Lv, i))) { const i = P.findIndex(p => !p.star); if (i >= 0) delete P[i].orbit; else P.push({ type: 'terre', x: 500, y: Math.round(worldH(Lv) * 0.8), r: 80 }); }
  fixStart(Lv);
  if (Lv.belts) { Lv.belts = Lv.belts.filter(b => P[b.p]); for (const b of Lv.belts) b.r = Math.max(b.r, Math.round(P[b.p].r + 30)); if (!Lv.belts.length) delete Lv.belts; }
  if (Lv.cru && !Lv.cru.length) delete Lv.cru;
  if (Lv.ev) { Lv.ev = Lv.ev.filter(e => P[e.i] && (e.k === 'trou' ? P[e.i].star && P[e.j] && P[e.j].star && e.i !== e.j : e.k === 'eveil' ? P[e.i].star : !P[e.i].star && P[e.to])); if (!Lv.ev.length) delete Lv.ev; }
  if (Lv.sky2 && !(Array.isArray(Lv.sky2) && SKY[Lv.sky2[1]])) delete Lv.sky2;
  for (const s of Lv.steps) if (s.type === 'cru' && s.c === undefined && Lv.cru) s.n = Math.max(1, Math.min(Lv.cru.length, s.n || 1));
  for (const c of Lv.cru || []) for (const k of ['ts', 'te']) if (c[k] && !(c[k] >= 1 && (c[k] < Lv.steps.length || (k === 'ts' && c[k] === Lv.steps.length)))) delete c[k]; // (ts = nombre d'objectifs : il arrive une fois le niveau réussi)
  if (Lv.radio) for (const m of Lv.radio) m.n = Math.max(1, Math.min(Math.max(1, Lv.steps.length), m.n || 1)); // messages radio : objectif qui existe encore // arrivée / départ liés à un objectif qui n'existe plus
  const n0 = Lv.steps.length; if (Lv.steps.some(s => !stepOk(Lv, s))) Lv.steps = Lv.steps.filter(s => stepOk(Lv, s));
  if (ED.sel && !opening && !selValid(Lv, ED.sel)) ED.sel = null;
  return n0 - Lv.steps.length;
}
const edFull = (k, txt) => { if ((EL()[k] || []).length < ED_MAX[k]) return false; edToast(`${ED_MAX[k]} ${txt} au plus par niveau`); return true; };

function closeEditor() {
  edBlur(); edKeep(); ED.left = { id: ED.cur + '|' + EL().name, sel: ED.sel, view: ED.view }; stopSolve(); histCommit(); saveDraft(true); edClean(); clearTimeout(changed.t); clearTimeout(setView.t);
  for (const id of ['edTop', 'edPanel', 'edCenter', 'edToast']) document.getElementById(id)?.remove();
  document.querySelector('.pop')?.remove();
  testMode = false;
  screen = 'home'; resize(); // retour à la mise en page du jeu
  openPerso();
}

// retour depuis un test
function backToEditor() {
  testMode = false; recMode = null; testRec = null; testRuns = null; cancelJobs();
  stripFrags(L); // morceaux de planète nés pendant l'essai
  screen = 'editor'; edClean();
  for (const id of ['edTop', 'edPanel', 'edCenter']) document.getElementById(id).style.display = '';
  selectLevel(ED.cur, true);
}

const EL = () => ED.levels[ED.cur];
// brouillon mémorisé : tout de suite (now) ou juste après la dernière retouche (un curseur qu'on glisse n'écrit pas à chaque pixel)
function saveDraft(now) {
  clearTimeout(saveDraft.t); saveDraft.t = 0;
  if (now !== true) { saveDraft.t = setTimeout(() => saveDraft(true), 300); return; }
  if (!persoSave('mine', ED.levels) && screen === 'editor') edToast('Mémoire pleine : le niveau n’est plus enregistré. Supprime d’anciennes créations.', 5000);
}
for (const ev of ['pagehide', 'blur']) addEventListener(ev, () => { if (saveDraft.t) saveDraft(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveDraft.t) saveDraft(true); });
const ser = Lv => JSON.stringify(Lv, (k, v) => k[0] === '_' ? undefined : v); // (sans les caches du moteur)

// ===== Annuler / rétablir =====
// chaque série de retouches (un curseur, un glissé…) forme un seul pas ; 80 pas au plus, par niveau ouvert
function histReset() { ED.hist = { u: [], r: [], last: ser(EL()), pend: false }; syncUndo(); }
function histRecord() {
  const h = ED.hist; if (!h) return;
  if (!h.pend) { h.u.push(h.last); if (h.u.length > 80) h.u.shift(); h.r = []; h.pend = true; }
  clearTimeout(histRecord.t); histRecord.t = setTimeout(histCommit, 450);
  syncUndo();
}
addEventListener('pointerdown', () => { if (screen === 'editor') histCommit(); }, true); // chaque nouveau geste (doigt posé) commence un nouveau pas d'annulation
function histCommit() { const h = ED.hist; if (!h || !h.pend) return; clearTimeout(histRecord.t); h.pend = false; h.last = ser(EL()); syncUndo(); }
function histGo(dir) {
  edBlur(); edDrop(); histCommit();
  const h = ED.hist, from = dir < 0 ? h.u : h.r, to = dir < 0 ? h.r : h.u;
  if (!from.length) return;
  to.push(ser(EL()));
  const o = JSON.parse(from.pop());
  ED.levels[ED.cur] = o; h.last = ser(o);
  if (ED.sel && !selValid(o, ED.sel)) ED.sel = null;
  stopSolve(); L = o; invalidate(o); ED.hintCache = null; ED.rec = null; ED.lastResult = null;
  saveDraft(); edSee(); edTextures(); refreshTitle(); renderPanel(); updStab(); syncUndo();
  edToast(dir < 0 ? 'Annulé' : 'Rétabli', 900);
}
function syncUndo() {
  const u = document.getElementById('edUndo'), r = document.getElementById('edRedo'), h = ED.hist;
  if (u) u.disabled = !h || !h.u.length; if (r) r.disabled = !h || !h.r.length;
}
const selValid = (Lv, s) => s.kind === 'body' ? !!Lv.planets[s.i] : s.kind === 'zone' ? !!(Lv.steps[s.i] && Lv.steps[s.i].type === 'zone') : s.kind === 'belt' ? !!(Lv.belts && Lv.belts[s.i]) : s.kind === 'cru' ? !!(Lv.cru && Lv.cru[s.i]) : true;

// toute modification : la solution conseillée n'est plus valable, le niveau est à recalibrer
function changed(retexture) {
  const Lv = EL();
  histRecord();
  const lost = fixLevel(Lv); if (lost) edToast(lost > 1 ? `${lost} objectifs retirés : ils n’avaient plus de cible` : 'Objectif retiré : il n’avait plus de cible', 2600);
  if (ED.solve) { stopSolve(); if (ED.tab === 'solveur') renderPanel(); } // (le solveur cherchait sur l'ancien niveau)
  invalidate(Lv);
  delete Lv.hint; delete Lv.stars; Lv.dirty = true; if (Lv.byFlight) { delete Lv.byFlight; delete Lv.manual; } if (ED.rec && ED.rec.level === Lv) ED.rec = null; // un vol enregistré ne vaut plus après une modification
  ED.hintCache = null;
  if (retexture || textures.length !== Lv.planets.length) { clearTimeout(changed.t); if (textures.length !== Lv.planets.length) edTextures(); else changed.t = setTimeout(edTextures, 120); }
  saveDraft();
  refreshTitle();
  clearTimeout(changed.s); changed.s = setTimeout(updStab, 250);
}
// retouche sans effet sur le jeu (nom, ciel) : seulement mémorisée
function edited() { histRecord(); saveDraft(); refreshTitle(); }

// stabilité du niveau : sans le vaisseau, rien ne doit se défaire tout seul (aucun astre détachable ne touche une étoile
// ni n'entre dans ses zones de décomposition ou d'aspiration)
let stabRes = { ok: true };
function updStab() {
  const b = document.getElementById('edStab'); if (!b || !ED.levels || !ED.levels[ED.cur]) return;
  const Lv = EL(); stabRes = stabilityOf(Lv, i => { const p = Lv.planets[i]; return p.name || (p.star ? 'l’étoile' : TYPE_LABEL[p.type] || p.type); });
  b.className = 'edStab ' + (stabRes.ok ? 'ok' : 'ko'); b.textContent = stabRes.ok ? '✓ Stable' : '⚠ Instable';
}
function showStabTip() {
  edToast(stabRes.ok ? 'Stable : sans le vaisseau, rien ne se défait tout seul.' : `Instable : ${stabRes.text} (vers ${Math.round(stabRes.t)} s).`, 4000);
}

function selectLevel(i, keepHist) {
  edBlur(); stopSolve(); histCommit(); edDrop();
  if (!keepHist) { ED.view = null; ED.rec = null; } // (le cadrage d'un autre niveau montrerait du vide)
  ED.cur = i; if (!keepHist) { ED.sel = null; ED.scr = {}; } ED.hintCache = null; // (retour d'un essai : on retrouve l'élément, l'onglet et la place dans la liste)
  L = EL(); lvl = i; invalidate(L);
  if (!keepHist || !ED.hist) histReset();
  editorLayout(); edSee(); edTextures(true);
  refreshTitle(); renderPanel(); updStab(); syncUndo();
}
// dessins des astres : seuls ceux qui ont changé (aspect, taille, zoom) sont refaits
let edSig = [];
function edTextures(all) {
  clearTimeout(changed.t); if (screen !== 'editor' || !ED.levels[ED.cur]) return;
  L = EL(); const P = L.planets, n = P.length;
  const sig = i => { const { x, y, orbit, name, loose, core, coreR, crust, flow, g, dz, az, ez, spin, axis, ring, ringForm, ringTilt, ...q } = P[i]; return JSON.stringify(q) + '|' + Math.round(texR(P[i])) + '|' + texSeed(i); };
  for (let i = n; i < textures.length; i++) { freeCv(textures[i]); freeCv(nightTex[i]); if (globeMaps[i]) freeCv(globeMaps[i].c); }
  textures.length = nightTex.length = n; globeMaps.length = n; edSig.length = n;
  for (let i = 0; i < n; i++) {
    const s = sig(i); if (!all && edSig[i] === s && textures[i] && textures[i].width) continue;
    freeCv(textures[i]); freeCv(nightTex[i]); if (globeMaps[i]) freeCv(globeMaps[i].c);
    const p = P[i], sk = !p.star && skinOf(p); edSig[i] = s; globeMaps[i] = undefined; bodyRGB[i] = undefined;
    textures[i] = paintBody(p, texR(p), texSeed(i)); nightTex[i] = sk === 'cite' || sk === 'cendre' || (!p.star && mkNight(p)) ? paintBody(p, texR(p), texSeed(i), false, true) : null;
  }
}
// étendue du contenu (monde) : le cadre du niveau et tout ce qui est posé, même hors du cadre
function edBounds(Lv) {
  let x0 = 0, y0 = 0, x1 = WORLD_W, y1 = worldH(Lv); const add = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
  for (const p of Lv.planets) add(p.x, p.y, p.r); for (const s of Lv.steps) if (s.type === 'zone') add(s.x, s.y, s.r); for (const c of Lv.cru || []) add(c.x, c.y, c.len / 2);
  return [x0, y0, x1, y1];
}
// plus aucun élément à l'écran (astre supprimé, annulation…) : la vue se recadre sur le niveau au lieu de montrer du vide
function edSee() {
  const Lv = EL(), on = (x, y, r) => { const sx = ox + x * scale, sy = oy + y * scale, q = r * scale; return sx + q > 12 && sx - q < W - 12 && sy + q > ED.top + 12 && sy - q < ED.mapBottom - 12; };
  if (Lv.planets.some(p => on(p.x, p.y, p.r)) || Lv.steps.some(s => s.type === 'zone' && on(s.x, s.y, s.r)) || (Lv.cru || []).some(c => on(c.x, c.y, c.len / 2))) return;
  fitView();
}

// ===== Mise en page : carte entre la barre du haut et le panneau du bas (qu'on tire au doigt) =====
// ED.view : cadrage choisi au doigt (déplacement, zoom) ; null = tout le niveau visible
const sheetHeights = () => { const min = 66 + safeBot; return { min, mid: Math.max(min + 120, Math.round(H * 0.45)), max: Math.max(min + 200, Math.round(H - ED.top - 110)) }; };
function editorLayout() {
  const top = document.getElementById('edTop');
  ED.top = top ? top.getBoundingClientRect().bottom : safeTop + 50;
  const hs = sheetHeights();
  if (!ED.sheetDrag) ED.sheetH = hs[ED.sheet] || hs.mid;
  ED.mapBottom = H - ED.sheetH;
  const p = document.getElementById('edPanel');
  if (p) p.style.height = ED.sheetH + 'px';
  const c = document.getElementById('edCenter');
  if (c) { c.style.top = Math.max(ED.top + 8, ED.mapBottom - c.offsetHeight - 34) + 'px'; c.style.opacity = ED.mapBottom - ED.top < c.offsetHeight + 52 ? 0 : 1; c.style.pointerEvents = c.style.opacity === '0' ? 'none' : ''; }
  if (ED.view) { ({ scale, ox, oy } = ED.view); return; }
  const area = Math.max(80, ED.mapBottom - ED.top - 8), hh = ED.levels && ED.levels[ED.cur] ? worldH(EL()) : WORLD_H;
  scale = Math.min(W / WORLD_W, area / hh);
  ox = (W - WORLD_W * scale) / 2;
  oy = ED.top + 4 + (area - hh * scale) / 2;
}
const setView = (sc, x, y) => {
  { // la carte ne peut pas être poussée hors de l'écran : une partie du niveau reste toujours visible
    const [x0, y0, x1, y1] = edBounds(EL()), mx = Math.min(90, (x1 - x0) * sc / 2), my = Math.min(90, (y1 - y0) * sc / 2);
    x = Math.max(mx - x1 * sc, Math.min(W - mx - x0 * sc, x)); y = Math.max(ED.top + my - y1 * sc, Math.min(ED.mapBottom - my - y0 * sc, y)); }
  ED.view = { scale: sc, ox: x, oy: y }; editorLayout();
  clearTimeout(setView.t); setView.t = setTimeout(edTextures, 250); // textures nettes après un zoom
};
const fitView = () => { // tout voir : le cadre du niveau, et plus large si des éléments sont posés en dehors
  const Lv = EL(), [x0, y0, x1, y1] = edBounds(Lv), area = Math.max(80, ED.mapBottom - ED.top - 8);
  ED.view = null; editorLayout();
  if (x0 < 0 || y0 < 0 || x1 > WORLD_W || y1 > worldH(Lv)) { const m = 60, sc = Math.min(W / (x1 - x0 + 2 * m), area / (y1 - y0 + 2 * m)); setView(sc, W / 2 - (x0 + x1) / 2 * sc, ED.top + 4 + area / 2 - (y0 + y1) / 2 * sc); }
  edTextures();
};
function setSheet(k) { ED.sheet = k; editorLayout(); renderPanel(); }

// ===== Interface =====
function buildUI() {
  for (const id of ['edTop', 'edPanel', 'edCenter']) document.getElementById(id)?.remove();
  const top = el('div', { id: 'edTop', class: 'ed' },
    el('button', { class: 'ic', title: 'Mes niveaux', onclick: closeEditor }, '‹'),
    el('button', { class: 'ttl', id: 'edTitle', onclick: levelMenu }, el('span', {}), el('i', {}, '▼')),
    el('button', { class: 'ic', id: 'edUndo', title: 'Annuler', onclick: () => histGo(-1) }, '↶'),
    el('button', { class: 'ic', id: 'edRedo', title: 'Rétablir', onclick: () => histGo(1) }, '↷'),
    el('button', { class: 'pri', style: 'padding:0 14px', onclick: () => testLevel() }, '▶ Tester'));
  const head = el('div', { class: 'edHead' }, el('div', { class: 'edGrip' }, el('i')), el('div', { class: 'edTabs', id: 'edTabs' }));
  const panel = el('div', { id: 'edPanel', class: 'ed' }, head, el('div', { class: 'edSub', id: 'edSub' }), el('div', { class: 'edBody', id: 'edBody' }));
  sheetGestures(panel, head);
  const center = el('div', { id: 'edCenter', class: 'ed' },
    el('div', { class: 'edStab', id: 'edStab', onclick: showStabTip }),
    el('button', { title: 'Cadrer', onclick: fitView }, '⤢'),
    el('button', { title: 'Ajouter', onclick: () => addMenu(W / 2, (ED.top + ED.mapBottom) / 2) }, '＋'));
  document.body.append(top, panel, center);
  editorLayout(); updStab(); syncUndo();
}
// le panneau se tire au doigt par sa poignée ou ses onglets : replié, à moitié ou grand ; un appui sur la poignée l'ouvre ou le replie
function sheetGestures(panel, head) {
  let st = null;
  head.addEventListener('click', ev => { if (performance.now() - (ED.noClick || 0) < 80) { ev.stopPropagation(); ev.preventDefault(); } }, true);
  head.addEventListener('pointerdown', e => { st = { y: e.clientY, h: ED.sheetH, t: performance.now(), moved: false, id: e.pointerId, onGrip: !!e.target.closest('.edGrip'), vy: 0, ly: e.clientY, lt: performance.now() }; });
  addEventListener('pointermove', e => { // (sur toute la fenêtre : le doigt quitte vite la poignée)
    if (!st || e.pointerId !== st.id) return;
    const dy = e.clientY - st.y;
    if (!st.moved && Math.abs(dy) < 7) return;
    if (!st.moved) { st.moved = true; panel.classList.add('drag'); ED.sheetDrag = true; }
    const hs = sheetHeights(), now = performance.now();
    st.vy = (e.clientY - st.ly) / Math.max(1, now - st.lt); st.ly = e.clientY; st.lt = now;
    ED.sheetH = Math.max(hs.min, Math.min(hs.max, st.h - dy));
    editorLayout();
  });
  const end = e => {
    if (!st || (e && e.pointerId !== st.id)) return;
    const s = st; st = null;
    if (!s.moved) { if (s.onGrip) setSheet(ED.sheet === 'mid' ? 'min' : 'mid'); return; }
    panel.classList.remove('drag'); ED.sheetDrag = false;
    const hs = sheetHeights(), proj = ED.sheetH - s.vy * 180; // un geste vif va plus loin
    const k = ['min', 'mid', 'max'].reduce((a, b) => Math.abs(hs[b] - proj) < Math.abs(hs[a] - proj) ? b : a);
    ED.noClick = performance.now(); // (pas d'onglet choisi à la fin d'un glissé)
    setSheet(k);
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
}

function refreshTitle() {
  const t = document.querySelector('#edTitle span'); if (!t) return;
  const Lv = EL(); t.textContent = (Lv.name || 'Sans nom') + (Lv.dirty || !Lv.hint ? ' •' : '');
}

// ===== Panneau =====
// chaque écran du panneau (onglet, réglage d'un astre, d'un croiseur…) garde sa place : on y revient là où on l'avait laissé
function edKeep() { const b = document.getElementById('edBody'); if (b && b.dataset.k && b.offsetHeight) ED.scr[b.dataset.k] = b.scrollTop; const s = document.querySelector('#edSub .strip'); if (s && s.dataset.k && s.offsetWidth) ED.strip[s.dataset.k] = s.scrollLeft; }
function renderPanel() {
  if (ED.sliding) { ED.reRender = true; return; } // (un curseur est sous le doigt : on ne le remplace pas, le panneau se redessine ensuite)
  const tabs = document.getElementById('edTabs'), body = document.getElementById('edBody');
  if (!tabs) return;
  if (!renderPanel.busy) { renderPanel.busy = true; try { edBlur(); } finally { renderPanel.busy = false; } } else return; // (la saisie en cours est validée d'abord ; elle redessine peut-être le panneau, une seule fois suffit)
  edKeep();
  const Lv = EL(), sub = document.getElementById('edSub'); if (ED.sel && !selValid(Lv, ED.sel)) ED.sel = null; const sel = ED.sel;
  tabs.innerHTML = '';
  const astreT = sel && sel.kind === 'body' && Lv.planets[sel.i] ? (Lv.planets[sel.i].star ? 'Étoile' : 'Astre') : sel && sel.kind === 'belt' ? 'Ceinture' : sel && sel.kind === 'cru' ? 'Croiseur' : 'Astres';
  [['astre', astreT], ['obj', 'Objectifs'], ['niveau', 'Niveau'], ['solveur', 'Vérifier']].forEach(([k, t]) =>
    tabs.append(el('button', { class: ED.tab === k && ED.sheet !== 'min' ? 'on' : '', onclick: () => { ED.tab = k; if (ED.sheet === 'min') ED.sheet = 'mid'; editorLayout(); renderPanel(); } }, t)));
  body.style.display = ED.sheet === 'min' ? 'none' : '';
  sub.style.display = ED.sheet === 'min' ? 'none' : ''; sub.innerHTML = body.innerHTML = ''; ED.pg = '';
  ({ astre: panelBody, obj: panelSteps, niveau: panelLevel, solveur: panelSolver })[ED.tab](body, sub);
  sub.classList.toggle('sep', !!sub.firstChild);
  const k = [ED.tab, ED.tab === 'astre' && sel ? sel.kind : '', ED.pg].join('|'), who = k + JSON.stringify(sel);
  body.classList.toggle('in', body.dataset.w !== who); body.dataset.w = who; body.dataset.k = k;
  const st = sub.querySelector('.strip'), on = st && st.querySelector('.on');
  if (st) { st.scrollLeft = ED.strip[st.dataset.k] || 0; if (on && (on.offsetLeft < st.scrollLeft + 12 || on.offsetLeft + on.offsetWidth > st.scrollLeft + st.clientWidth - 12)) st.scrollLeft = on.offsetLeft - st.clientWidth / 2 + on.offsetWidth / 2; }
  if (ED.fresh) { delete ED.scr[k]; ED.fresh = false; }
  if (ED.sheet !== 'min') body.scrollTop = ED.scr[k] || 0;
  if (ED.newStep) { const n = body.querySelectorAll('.step')[Lv.steps.length - 1]; ED.newStep = false; if (n) { n.classList.add('new'); if (body.offsetHeight) body.scrollTop = n.offsetTop - body.offsetTop - 10; } }
}
// sélection depuis la carte (ou une liste) : le panneau s'ouvre sur ses réglages
function selectThing(s) {
  ED.sel = s;
  if (s) ED.tab = s.kind === 'zone' ? 'obj' : 'astre';
  if (s && ED.sheet === 'min') ED.sheet = 'mid';
  editorLayout(); renderPanel();
}

// curseur fait pour le doigt : on le tire de n'importe où, d'autant qu'on glisse (il ne saute jamais sous le doigt) ; un geste vers le haut
// ou le bas fait défiler le panneau sans rien changer ; − et + avancent d'un cran, et de plus en plus vite si on garde le doigt posé
const slider = (label, min, max, step, value, fmtv, oninput) => {
  const v = el('b', {}, fmtv(value)), r = el('input', { type: 'range', min, max, step, value, oninput: () => { const x = +r.value; v.textContent = fmtv(x); fill(); oninput(x); } });
  const pc = x => max > min ? Math.max(0, Math.min(1, (x - min) / (max - min))) : 0, pos = x => `calc(14px + (100% - 28px) * ${pc(x).toFixed(4)})`; // (le bouton fait 28 px)
  const fill = () => { const z = min < 0 && max > 0 ? 0 : min, x = +r.value; r.style.setProperty('--a', pos(Math.min(z, x))); r.style.setProperty('--b', pos(Math.max(z, x))); };
  const put = x => { const o = r.value; r.value = Math.max(min, Math.min(max, x)); if (r.value !== o) r.dispatchEvent(new Event('input')); };
  const box = el('div', { class: 'sl' }), grip = el('div', { class: 'slG' }, r);
  let d = null;
  const hold = on => { ED.sliding = on; box.classList.toggle('on', on); if (!on && ED.reRender) { ED.reRender = false; renderPanel(); } };
  const end = e => { if (!d || (e && e.pointerId !== d.id)) return; const on = d.on; d = null; if (on) hold(false); };
  grip.addEventListener('pointerdown', e => { if (e.isPrimary) d = { id: e.pointerId, x: e.clientX, y: e.clientY, v: +r.value, on: false }; });
  grip.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { d = null; return; } if (Math.abs(dx) < 5) return; d.on = true; d.x = e.clientX; try { grip.setPointerCapture(e.pointerId); } catch (err) {} hold(true); return; }
    put(d.v + dx / Math.max(60, r.clientWidth - 28) * (max - min));
  });
  grip.addEventListener('touchmove', e => { if (d && d.on && e.cancelable) e.preventDefault(); }, { passive: false }); // (une fois le curseur tiré, le panneau ne défile plus)
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.addEventListener(k, end);
  const btn = (t, s) => { let tm = 0, n = 0;
    const stop = () => { clearTimeout(tm); tm = 0; if (n) hold(false); };
    const b = el('button', { title: s < 0 ? 'Moins' : 'Plus', onclick: () => { if (n) { n = 0; return; } put(+r.value + s * step); } }, t);
    const rep = () => { if (!b.isConnected || screen !== 'editor') { stop(); return; } if (!n) hold(true); n++; put(+r.value + s * step * (n > 45 ? 5 : n > 20 ? 2 : 1)); tm = setTimeout(rep, n < 8 ? 110 : 50); };
    b.addEventListener('pointerdown', () => { n = 0; clearTimeout(tm); tm = setTimeout(rep, 380); });
    for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, stop);
    b.addEventListener('contextmenu', e => e.preventDefault());
    return b; };
  fill();
  box.append(el('div', { class: 'slT' }, el('span', {}, label), v), el('div', { class: 'slC' }, btn('−', -1), grip, btn('＋', 1)));
  return box;
};
const toggle = (label, on, hint, f) => el('label', { class: 'row tog' }, el('span', {}, label), el('input', { type: 'checkbox', checked: !!on, onchange: e => f(e.target.checked) }), hint ? el('span', { class: 'hint' }, hint) : null);
// réglages rangés par pages : une barre d'icônes, une seule page affichée à la fois (la même d'un astre à l'autre)
const sec = (key, title, note, ...kids) => ({ key, title, note, kids });
const PAGES = { look: ['🎨', 'Aspect'], skin: ['🖌️', 'Détails'], size: ['📏', 'Taille'], move: ['🔄', 'Mouvement'], zones: ['🔥', 'Zones'], ring: ['💍', 'Anneaux'], belts: ['⭕', 'Ceintures'], mat: ['☄️', 'Matière'],
  cruBase: ['🛸', 'Réglages'], cruLook: ['🎨', 'Aspect'], cruLas: ['🔴', 'Laser'], cruHyp: ['⚡', 'Arrivée'], lvBase: ['🗺️', 'Général'], story: ['📖', 'Histoire'], sky2: ['🌌', 'Ciel'], ev: ['💥', 'Événements'], fuel: ['⛽', 'Gaz, chrono'] };
function pagesOf(body, sub, group, secs) {
  const cur = secs.find(s => s.key === ED.page[group]) || secs[0]; ED.pg = cur.key;
  const strip = el('div', { class: 'strip' }, secs.map(s => el('button', { class: s === cur ? 'on' : '', title: s.title, onclick: () => { if (ED.page[group] === s.key) { body.scrollTo({ top: 0, behavior: 'smooth' }); return; } ED.page[group] = s.key; renderPanel(); } }, el('b', {}, PAGES[s.key][0]), PAGES[s.key][1])));
  strip.dataset.k = group; sub.append(strip);
  body.append(el('div', { class: 'pgNote' }, cur.title, cur.note ? el('small', {}, cur.note) : null), ...cur.kids.filter(Boolean));
}
// petit dessin d'un astre ou d'un croiseur, tel qu'il est vraiment (gardé en mémoire)
const edThumbs = new Map();
function thumb(key, paint) {
  let c = edThumbs.get(key);
  if (!c) { if (edThumbs.size > 120) edThumbs.clear(); c = el('canvas', { width: 72, height: 72 }); const s = paint(), k = 72 / Math.max(s.width, s.height); c.getContext('2d').drawImage(s, (72 - s.width * k) / 2, (72 - s.height * k) / 2, s.width * k, s.height * k); edThumbs.set(key, c); }
  const n = el('canvas', { width: 72, height: 72 }); n.getContext('2d').drawImage(c, 0, 0); return n;
}
const bodyThumb = (p, seed) => { const { x, y, r, orbit, name, loose, core, coreR, crust, flow, g, dz, az, ez, spin, roll, axis, ring, ringForm, ringTilt, ringFlat, ...q } = p; return thumb(JSON.stringify(q) + seed, () => paintBody({ ...q, r: 60 }, 36, seed)); };
const cruThumb = (c, k) => thumb('c' + [c.m, c.pal, c.sk, c.sd ?? k].join(), () => cruPreview(c, k).cv);
// en-tête de l'élément choisi : retour à la liste, élément précédent ou suivant (astres puis croiseurs)
// choix en images : une rangée qui se fait défiler du doigt
function pickStrip(key, items, cur, f) {
  const st = el('div', { class: 'strip pick' }, items.map(([v, pic, t]) => el('button', { class: v === cur ? 'on' : '', onclick: () => { ED.strip['p' + key] = st.scrollLeft; f(v); } }, pic, t)));
  requestAnimationFrame(() => { const on = st.querySelector('.on'); st.scrollLeft = ED.strip['p' + key] ?? 0; if (on && (on.offsetLeft < st.scrollLeft + 12 || on.offsetLeft + on.offsetWidth > st.scrollLeft + st.clientWidth - 12)) st.scrollLeft = on.offsetLeft - st.clientWidth / 2 + on.offsetWidth / 2; });
  return st;
}
function selNav(sub, pic, title, note, menu) {
  const Lv = EL(), all = [...Lv.planets.map((p, i) => ({ kind: 'body', i })), ...(Lv.cru || []).map((c, i) => ({ kind: 'cru', i }))], at = all.findIndex(s => s.kind === ED.sel.kind && s.i === ED.sel.i);
  const go = d => { const s = all[(at + d + all.length) % all.length]; selectThing(s); (s.kind === 'cru' ? focusCru : focusOn)(s.i, true); };
  sub.append(el('div', { class: 'selHead' }, el('button', { title: 'Tous les astres', onclick: () => { if (ED.sel && ED.sel.kind === 'belt') selectThing({ kind: 'body', i: Lv.belts[ED.sel.i].p }); else { ED.sel = null; renderPanel(); } } }, '‹'), pic,
    el('div', {}, el('b', {}, title), el('span', {}, note)),
    at >= 0 && all.length > 1 ? [el('button', { title: 'Précédent', onclick: () => go(-1) }, '◂'), el('button', { title: 'Suivant', onclick: () => go(1) }, '▸')] : null,
    menu ? el('button', { title: 'Plus', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.left + r.width / 2, r.bottom - 10); } }, '⋯') : null));
}
// la vue glisse jusqu'à un point (et s'approche s'il est trop petit pour être vu)
function edGlide(x, y, sc = scale) {
  cancelAnimationFrame(edGlide.t); const a = { sc: scale, x: (W / 2 - ox) / scale, y: ((ED.top + ED.mapBottom) / 2 - oy) / scale }, t0 = performance.now();
  const go = () => { if (screen !== 'editor') return; const u = Math.min(1, (performance.now() - t0) / 280), e = 1 - (1 - u) ** 3, s = a.sc * (sc / a.sc) ** e, X = a.x + (x - a.x) * e, Y = a.y + (y - a.y) * e; setView(s, W / 2 - X * s, (ED.top + ED.mapBottom) / 2 - Y * s); if (u < 1) edGlide.t = requestAnimationFrame(go); };
  go();
}
function edFocus(x, y, r, near) { // near : depuis une liste, on s'approche d'un élément minuscule
  const base = Math.min(W / WORLD_W, (ED.mapBottom - ED.top - 8) / worldH(EL())), sc = near && r * scale < 9 ? Math.max(scale, Math.min(base * 8, 24 / r)) : scale, sx = ox + x * scale, sy = oy + y * scale;
  if (sc === scale && sx > 20 && sx < W - 20 && sy > ED.top + 20 && sy < ED.mapBottom - 20) return;
  edGlide(x, y, sc);
}
const bodyLabel = (Lv, i) => { const p = Lv.planets[i]; return `${p.name || TYPE_LABEL[p.type] || p.type} (${i + 1})`; };
const bodyOptions = (Lv, cur, filter = () => true) => Lv.planets.map((p, i) => filter(p, i) ? el('option', { value: i, selected: i === cur }, bodyLabel(Lv, i)) : null);
const bodyCol = p => p.star ? starRGBhex(p) : p.type === 'perso' ? (p.color || TYPE_COL.perso) : p.tint || TYPE_COL[p.type] || '#888';
const starRGBhex = p => { const t = p.temp ?? 0.5, c = t < 0.5 ? [255, Math.round(120 + 200 * t), Math.round(60 + 140 * t)] : [Math.round(255 - 60 * (t - 0.5)), Math.round(220 + 30 * (t - 0.5)), Math.round(130 + 250 * (t - 0.5))]; return '#' + c.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join(''); };
const trm = v => v ? `${(Math.abs(v) * 60 / (2 * Math.PI)).toFixed(1)} tr/min ${v > 0 ? '↻' : '↺'}` : 'aucune';

// --- Astres ---
function panelBody(body, sub) {
  const Lv = EL(), s = ED.sel;
  if (s && s.kind === 'belt' && Lv.belts && Lv.belts[s.i]) return panelBelt(body, s.i, sub);
  if (s && s.kind === 'cru' && Lv.cru && Lv.cru[s.i]) return panelCru(body, s.i, sub);
  if (s && s.kind === 'start') { body.append(el('div', { class: 'hint' }, 'La fusée de départ : fais-la glisser autour de sa planète, ou sur une autre planète fixe.')); }
  const sel = s && s.kind === 'body' && Lv.planets[s.i] ? s.i : -1;
  if (sel < 0) { // rien de choisi : ajouter, et la liste de tous les astres (même hors de l'écran)
    body.append(el('div', { class: 'grid' },
      el('button', { class: 'tile', onclick: () => addBody('planet') }, el('b', {}, '🪐'), 'Planète'),
      el('button', { class: 'tile', onclick: () => addBody('moon') }, el('b', {}, '🌙'), 'Lune'),
      el('button', { class: 'tile', onclick: () => addBody('star') }, el('b', {}, '☀️'), 'Étoile'),
      el('button', { class: 'tile', disabled: (Lv.cru || []).length >= CRU_MAX, onclick: () => addCru() }, el('b', {}, '🛸'), 'Croiseur')));
    body.append(el('div', { class: 'hint' }, 'Toucher : choisir · Glisser : déplacer · Appui long : menu (ou « ajouter ici » dans le vide) · Deux doigts : zoom · Double appui : tout voir.'));
    body.append(el('div', { class: 'blist' }, Lv.planets.map((p, i) => el('button', { class: 'bitem', onclick: () => { selectThing({ kind: 'body', i }); focusOn(i, true); } },
      bodyThumb(p, texSeed(i)), `${i + 1}. ${p.name || TYPE_LABEL[p.type]}`,
      el('small', {}, [p.star ? 'étoile' : '', p.orbit ? `en orbite de ${p.orbit.p + 1}` : '', i === Lv.start.p ? 'départ' : ''].filter(Boolean).join(' · '))))));
    if ((Lv.cru || []).length) body.append(el('div', { class: 'blist' }, Lv.cru.map((c, i) => el('button', { class: 'bitem', onclick: () => { selectThing({ kind: 'cru', i }); focusCru(i, true); } },
      cruThumb(c, i), `${c.nom || CRU_LABEL[c.m]}`, el('small', {}, cruNote(c))))));
    return;
  }
  const p = Lv.planets[sel], belts = (Lv.belts || []).map((b, k) => [b, k]).filter(([b]) => b.p === sel);
  selNav(sub, bodyThumb(p, texSeed(sel)), p.name || TYPE_LABEL[p.type], `n° ${sel + 1}${p.orbit ? ` · en orbite de ${bodyLabel(Lv, p.orbit.p)}` : ''}${sel === Lv.start.p ? ' · départ' : ''}`, (x, y) => bodyMenu(sel, x, y));
  const S = [];

  // apparence
  const look = [];
  const setType = t => { if (t === p.type) return; if (t === 'soleil' && startOk(Lv, sel) && Lv.planets.filter((q, i) => startOk(Lv, i)).length < 2) { alertBox('Il faut garder au moins une planète fixe pour le départ.'); return; } p.type = t; if (t === 'soleil') p.star = true; else delete p.star; changed(true); renderPanel(); };
  look.push(pickStrip('type', BODY_TYPES.map(t => [t, bodyThumb({ type: t, star: t === 'soleil' || undefined }, 7), TYPE_LABEL[t] === 'Personnalisée' ? 'Perso' : TYPE_LABEL[t]]), p.type, setType));
  look.push(el('div', { class: 'row' }, el('label', {}, 'Nom'), el('input', { type: 'text', value: p.name || '', placeholder: bodyName({ type: p.type }), onchange: e => { if (e.target.value.trim()) p.name = e.target.value.trim().slice(0, 30); else delete p.name; edited(); renderPanel(); } })));
  if (p.star) {
    look.push(slider('Couleur', 0, 1, 0.05, p.temp ?? 0.5, v => starName({ temp: v }), v => { p.temp = +v.toFixed(2); changed(true); }));
    look.push(slider('Intensité', 0.3, 2, 0.05, p.lum ?? 1, v => `× ${v.toFixed(2)}`, v => { p.lum = +v.toFixed(2); if (p.lum === 1) delete p.lum; changed(false); }));
    look.push(el('div', { class: 'hint' }, 'De la géante rouge à la naine blanche. Plus une étoile est grosse et intense, plus ses ombres sont marquées.'));
  } else if (p.type === 'perso') {
    look.push(el('div', { class: 'row' }, el('label', {}, 'Couleur'),
      el('input', { type: 'color', value: p.color || '#8a7fd0', oninput: e => { p.color = e.target.value; changed(true); } }),
      el('select', { onchange: e => { p.style = e.target.value; changed(true); } }, Object.entries(STYLES).map(([k, t]) => el('option', { value: k, selected: k === (p.style || 'roche') }, t)))));
  } else {
    look.push(el('div', { class: 'row' }, el('label', {}, 'Teinte'),
      el('input', { type: 'checkbox', checked: !!p.tint, onchange: e => { if (e.target.checked) p.tint = p.tint || '#ff6a3d'; else { delete p.tint; delete p.shade; } changed(true); renderPanel(); } }),
      p.tint ? el('input', { type: 'color', value: p.tint, oninput: e => { p.tint = e.target.value; changed(true); } }) : el('span', { class: 'hint' }, 'couleurs d’origine')));
    if (p.tint) look.push(slider('Nuance', 0.1, 1, 0.05, p.shade ?? 0.6, v => `${Math.round(v * 100)} %`, v => { p.shade = +v.toFixed(2); changed(true); }));
  }
  if (!p.star) look.push(slider('Axe', -90, 90, 1, p.axis || 0, v => `${v}°`, v => { p.axis = v; if (!v) delete p.axis; changed(false); }));
  S.push(sec('look', 'Apparence', p.star ? starName(p) : TYPE_LABEL[p.type], ...look));
  if (!p.star) S.push(panelSkin(p)); // aspect des mondes de l'histoire : habillage et palette, atmosphère, marques

  // taille et gravité
  const gv = el('div', { class: 'hint' }, gText(p));
  S.push(sec('size', 'Taille et gravité', `${p.r} m · × ${(p.g || 1).toFixed(2)}`,
    slider('Taille', 8, 400, 1, p.r, v => `${v} m`, v => { p.r = v; if (p.orbit) placeMoon(Lv, sel); placeTree(Lv, sel); changed(true); }),
    slider('Gravité', 0.2, p.star ? 15 : 5, 0.05, p.g || 1, v => `× ${v.toFixed(2)}`, v => { p.g = +v.toFixed(2); if (p.g === 1) delete p.g; gv.textContent = gText(p); changed(false); }),
    gv, el('div', { class: 'hint' }, 'Astuce : la poignée ↔ sur la carte change aussi la taille.')));

  // mouvement : orbite et rotations
  const mv = [];
  const parents = Lv.planets.map((q, i) => i).filter(i => i !== sel && !isUnder(Lv, i, sel));
  if (sel !== Lv.start.p && parents.length) mv.push(toggle('En orbite', p.orbit, 'tourne autour d’un autre astre', on => {
    if (on) {
      const par = parents.reduce((a, b) => hyp(Lv.planets[b].x - p.x, Lv.planets[b].y - p.y) < hyp(Lv.planets[a].x - p.x, Lv.planets[a].y - p.y) ? b : a), q = Lv.planets[par];
      p.orbit = { p: par, d: Math.round(hyp(p.x - q.x, p.y - q.y)), a0: +Math.atan2(p.y - q.y, p.x - q.x).toFixed(4), dir: 1 };
      placeMoon(Lv, sel); placeTree(Lv, sel);
    } else delete p.orbit;
    changed(false); renderPanel();
  }));
  else if (sel === Lv.start.p) mv.push(el('div', { class: 'hint' }, 'Planète de départ : elle reste fixe.'));
  if (p.orbit) {
    mv.push(el('div', { class: 'row' }, el('label', {}, 'Autour de'),
      el('select', { onchange: e => { p.orbit.p = +e.target.value; placeMoon(Lv, sel); placeTree(Lv, sel); changed(false); renderPanel(); } }, bodyOptions(Lv, p.orbit.p, (q, i) => parents.includes(i)))));
    mv.push(slider('Distance', Lv.planets[p.orbit.p].r + p.r + 15, 1200, 1, Math.round(p.orbit.d), v => `${v} m`, v => { p.orbit.d = v; placeMoon(Lv, sel); placeTree(Lv, sel); changed(false); }));
    mv.push(el('div', { class: 'row' }, el('label', {}, 'Sens'),
      el('button', { class: (p.orbit.dir || 1) === 1 ? 'pri' : '', style: 'flex:1', onclick: () => { p.orbit.dir = 1; changed(false); renderPanel(); } }, '↻ Horaire'),
      el('button', { class: p.orbit.dir === -1 ? 'pri' : '', style: 'flex:1', onclick: () => { p.orbit.dir = -1; changed(false); renderPanel(); } }, '↺ Inverse')));
    const q = Lv.planets[p.orbit.p], per = 2 * Math.PI * Math.sqrt(p.orbit.d ** 3 / bodyMass(q));
    mv.push(el('div', { class: 'hint' }, `Un tour en ${Math.round(per)} s. Fais glisser l’astre pour changer sa place sur l’orbite.`));
  }
  if (p.star) mv.push(slider('Rotation', -0.4, 0.4, 0.01, starSpin(p, sel), trm, v => { p.spin = +v.toFixed(2); changed(false); }));
  else {
    mv.push(slider('Sur son axe', -0.4, 0.4, 0.01, p.roll || 0, trm, v => { if (v) p.roll = +v.toFixed(2); else delete p.roll; changed(false); }));
    mv.push(slider('En roue', -0.4, 0.4, 0.01, p.spin || 0, trm, v => { if (v) p.spin = +v.toFixed(2); else delete p.spin; changed(false); }));
  }
  S.push(sec('move', 'Mouvement', p.orbit ? `orbite ${Math.round(p.orbit.d)} m` : 'fixe', ...mv));

  if (p.star) { // zones de l'étoile (en rayons d'étoile)
    const zr = v => v ? `${v.toFixed(1)} × rayon` : 'aucune';
    S.push(sec('zones', 'Zones de l’étoile', [p.dz && 'décompose', p.az && 'aspire'].filter(Boolean).join(' · ') || 'aucune',
      slider('Décompose', 0, 8, 0.1, +p.dz || 0, zr, v => { if (v >= 1.05) p.dz = +v.toFixed(1); else delete p.dz; if (p.az && p.dz && p.az > p.dz) p.az = p.dz; changed(false); }),
      slider('Aspire', 0, 8, 0.1, +p.az || 0, zr, v => { if (v >= 1.05) p.az = +Math.min(v, p.dz || v).toFixed(1); else delete p.az; changed(false); }),
      slider('Décor', 0, 12, 0.1, +p.ez || 0, zr, v => { if (v >= 1.05) p.ez = +v.toFixed(1); else delete p.ez; changed(false); }),
      el('div', { class: 'hint' }, 'Décompose : la surface des astres s’effrite. Aspire : plus près, ils s’y défont. Décor : des grains arrachés, sans effet.')));
  }

  // anneaux décoratifs
  const rg = [toggle('Anneaux', hasRings(p), 'le vaisseau les traverse et les brise', on => { if (on) p.ring = p.type === 'saturne' && !p.ring ? true : (typeof p.ring === 'string' ? p.ring : '#d6c496'); else p.ring = false; if (p.ring === true) delete p.ring; changed(false); renderPanel(); })];
  if (hasRings(p)) {
    rg.push(el('div', { class: 'row' }, el('label', {}, 'Forme'),
      el('select', { onchange: e => { if (e.target.value === 'classique') delete p.ringForm; else p.ringForm = e.target.value; changed(false); } }, Object.entries(RING_FORMS).map(([k, f]) => el('option', { value: k, selected: k === (p.ringForm || 'classique') }, f.label)))));
    rg.push(el('div', { class: 'row wrap' }, el('label', {}, 'Couleur'),
      ...RING_COLORS.map(col => el('button', { title: col, style: `width:30px;height:30px;min-height:0;padding:0;border-radius:15px;flex:none;background:${col};border:${ringColor(p) === col ? '3px solid #fff' : '1px solid rgba(255,255,255,.25)'}`, onclick: () => { p.ring = col; changed(false); renderPanel(); } })),
      el('input', { type: 'color', value: ringColor(p), oninput: e => { p.ring = e.target.value; changed(false); } })));
    rg.push(slider('Inclinaison', -90, 90, 1, p.ringTilt ?? Math.round(ringForm({ ringForm: p.ringForm }).tilt * 180 / Math.PI), v => `${v}°`, v => { p.ringTilt = v; changed(false); }));
    rg.push(slider('Aplatissement', 0.05, 1, 0.01, p.ringFlat ?? ringForm({ ringForm: p.ringForm }).flat, v => `${Math.round(v * 100)} %`, v => { p.ringFlat = +v.toFixed(2); changed(false); }));
  }
  S.push(sec('ring', 'Anneaux', hasRings(p) ? 'oui' : 'non', ...rg));

  // ceintures d'astéroïdes (plusieurs possibles, autour de n'importe quel astre, même en orbite)
  S.push(sec('belts', 'Ceintures d’astéroïdes', belts.length ? `${belts.length}` : 'aucune',
    ...belts.map(([b, k], n) => el('button', { class: 'bitem', onclick: () => selectThing({ kind: 'belt', i: k }) }, el('span', { class: 'dot', style: 'background:#9a8b78' }), `Ceinture ${n + 1}`, el('small', {}, `${Math.round(b.r)} m · ${Math.round(b.w)} m d’épaisseur ›`))),
    el('button', { onclick: () => addBelt(sel) }, '+ Ajouter une ceinture'),
    el('div', { class: 'hint' }, 'Infranchissables : le vaisseau s’y écrase. Elles suivent leur astre, même en orbite.')));

  // matière : ce qui se passe aux impacts
  if (!p.star) {
    const rocky = p.core ? p.core === 'roc' : (p.type === 'lune' || (!!p.orbit && !(Lv.planets[p.orbit.p] || {}).star));
    S.push(sec('mat', 'Matière et impacts', p.loose ? 'détachable' : 'fixe',
      toggle('Détachable', p.loose, 'les chocs le poussent et l’arrachent en éclats', on => { if (on) p.loose = true; else delete p.loose; changed(false); renderPanel(); }),
      el('div', { class: 'row' }, el('label', {}, 'Structure'),
        el('select', { onchange: e => { if (e.target.value) p.core = e.target.value; else delete p.core; changed(false); renderPanel(); } },
          [['', 'Selon le type'], ['roc', 'Rocheuse (sans magma)'], ['magma', 'Magmatique']].map(([v, t]) => el('option', { value: v, selected: (p.core || '') === v }, t)))),
      slider('Noyau', 0.05, 0.8, 0.01, p.coreR ?? (rocky ? 0.55 : 0.1), v => `${Math.round(v * 100)} %`, v => { p.coreR = +v.toFixed(2); changed(false); }),
      !rocky ? slider('Croûte', 0.03, 0.6, 0.01, p.crust ?? 0.1, v => `${Math.round(v * 100)} %`, v => { p.crust = +v.toFixed(2); changed(false); }) : null,
      slider('Magma', 0.3, 3, 0.1, p.flow ?? 1, v => `fluidité × ${v.toFixed(1)}`, v => { if (Math.abs(v - 1) < 0.05) delete p.flow; else p.flow = +v.toFixed(1); changed(false); })));
  }
  pagesOf(body, sub, 'body', S);
  body.append(el('div', { class: 'row', style: 'margin-top:4px' },
    el('button', { style: 'flex:1', onclick: () => dupBody(sel) }, '⧉ Dupliquer'),
    el('button', { class: 'dan', style: 'flex:1', onclick: () => removeBody(sel) }, 'Supprimer')));
}
const SKIN_TXT = { ...SKINS, glace: 'Banquise', ocean: 'Océan' }, MK_TXT = { balafre: 'Balafre', braises: 'Braises', calottes: 'Calottes polaires', cicatrice: 'Cicatrice', cratere: 'Cratères', cyclone: 'Cyclone', givre: 'Givre', lumieres: 'Lumières de villes', mer: 'Mers', nuages: 'Nuages', tache: 'Grande tache', taches: 'Taches' };
function panelSkin(p) {
  const kids = [];
  kids.push(el('div', { class: 'row' }, el('label', {}, 'Habillage'),
    el('select', { onchange: e => { const v = e.target.value; if (v) { p.skin = v; if (!Array.isArray(p.pal) || p.pal.length !== 4) p.pal = randPal(v); } else { delete p.skin; delete p.pal; } changed(true); renderPanel(); } },
      [['', 'Selon le type'], ...SKIN_OK.map(k => [k, SKIN_TXT[k] || k])].map(([k, t]) => el('option', { value: k, selected: k === (p.skin || '') }, t))),
    p.skin ? el('button', { style: 'flex:none', title: 'Autres couleurs', onclick: () => { p.pal = randPal(p.skin); changed(true); renderPanel(); } }, '🎲') : null));
  if (p.skin) kids.push(el('div', { class: 'row' }, el('label', {}, 'Palette'), ...['fond', 'clair', 'sombre', 'accent'].map((t, k) =>
    el('input', { type: 'color', title: t, value: p.pal[k], oninput: e => { p.pal[k] = e.target.value; changed(true); } }))));
  kids.push(el('div', { class: 'row' }, el('label', {}, 'Atmosphère'),
    el('input', { type: 'checkbox', checked: !!p.atmo, onchange: e => { if (e.target.checked) p.atmo = '#9ad8ff'; else delete p.atmo; changed(true); renderPanel(); } }),
    p.atmo ? el('input', { type: 'color', value: p.atmo, oninput: e => { p.atmo = e.target.value; changed(true); } }) : el('span', { class: 'hint' }, 'aucune')));
  const mk = p.mk || [];
  mk.forEach((m, k) => kids.push(el('div', { class: 'row' },
    el('select', { style: 'flex:1.4', onchange: e => { m[0] = e.target.value; changed(true); } }, MK_OK.map(t => el('option', { value: t, selected: t === m[0] }, MK_TXT[t] || t))),
    el('input', { type: 'checkbox', title: 'couleur choisie', checked: !!m[1], onchange: e => { if (e.target.checked) m[1] = '#ffe0a0'; else m.length = 1; changed(true); renderPanel(); } }),
    m[1] ? el('input', { type: 'color', value: m[1], oninput: e => { m[1] = e.target.value; changed(true); } }) : null,
    m[1] ? el('select', { style: 'flex:.9', onchange: e => { const v = +e.target.value; if (v === 1) m.length = 2; else m[2] = v; changed(true); } }, [0.5, 0.7, 1, 1.5, 2, 3].map(v => el('option', { value: v, selected: v === (m[2] || 1) }, `× ${v}`))) : null,
    el('button', { class: 'dan', onclick: () => { mk.splice(k, 1); if (!mk.length) delete p.mk; changed(true); renderPanel(); } }, '×'))));
  kids.push(el('button', { disabled: mk.length >= 6, onclick: () => { (p.mk = mk).push(['cratere']); changed(true); renderPanel(); } }, '＋ Marque (cratères, nuages, lumières…)'));
  kids.push(el('div', { class: 'hint' }, 'Les mondes de l’histoire : un habillage (dunes, cité-monde, cristal…) peint avec 4 couleurs, une atmosphère et jusqu’à 6 marques.'));
  return sec('skin', 'Habillage et détails', p.skin ? (SKIN_TXT[p.skin] || p.skin) : 'selon le type', ...kids);
}
const gText = p => `Gravité de surface : ${surfaceGravity(p).toFixed(0)} m/s²${p.star ? ' · une étoile brûle au contact' : ''}`;

function panelBelt(body, k, sub) {
  const Lv = EL(), b = Lv.belts[k], host = Lv.planets[b.p];
  selNav(sub, el('span', { class: 'dot', style: 'background:#9a8b78' }), 'Ceinture d’astéroïdes', `autour de ${bodyLabel(Lv, b.p)}`);
  body.append(el('div', { class: 'row' }, el('label', {}, 'Autour de'),
    el('select', { onchange: e => { b.p = +e.target.value; b.r = Math.max(b.r, Lv.planets[b.p].r + 30); changed(false); renderPanel(); } }, bodyOptions(Lv, b.p))));
  body.append(slider('Rayon', Math.round(host.r + 30), 1600, 1, Math.round(b.r), v => `${v} m`, v => { b.r = v; changed(false); }));
  body.append(slider('Épaisseur', 6, 300, 1, Math.round(b.w), v => `${v} m`, v => { b.w = v; changed(false); }));
  body.append(slider('Ovale', 0.15, 1, 0.01, b.e ?? 1, v => v >= 1 ? 'rond' : `${Math.round(v * 100)} %`, v => { if (v >= 1) delete b.e; else b.e = +v.toFixed(2); changed(false); }));
  body.append(slider('Inclinaison', -90, 90, 1, b.tilt ?? 0, v => `${v}°`, v => { if (v) b.tilt = v; else delete b.tilt; changed(false); }));
  body.append(slider('Couleurs', 0, 1, 0.05, b.vc ?? 0, v => v ? `${Math.round(v * 100)} %` : 'unies', v => { if (v) b.vc = +v.toFixed(2); else delete b.vc; changed(false); }));
  body.append(el('div', { class: 'row' }, el('label', {}, 'Teinte'),
    el('input', { type: 'checkbox', checked: !!b.bc, onchange: e => { if (e.target.checked) b.bc = '#b4e7d4'; else delete b.bc; changed(false); renderPanel(); } }),
    b.bc ? el('input', { type: 'color', value: b.bc, oninput: e => { b.bc = e.target.value; changed(false); } }) : el('span', { class: 'hint' }, 'roche grise')));
  body.append(slider('Densité', 0.3, 2.5, 0.05, b.dn ?? 1, v => `× ${v.toFixed(2)}`, v => { if (Math.abs(v - 1) < 0.03) delete b.dn; else b.dn = +v.toFixed(2); changed(false); }));
  body.append(slider('Rochers', 0.5, 2.5, 0.05, b.rs ?? 1, v => `× ${v.toFixed(2)}`, v => { if (Math.abs(v - 1) < 0.03) delete b.rs; else b.rs = +v.toFixed(2); changed(false); }));
  body.append(el('div', { class: 'hint' }, 'Sur la carte : poignée ↔ pour le rayon, poignée ↕ pour l’épaisseur.'));
  body.append(el('div', { class: 'row' },
    el('button', { style: 'flex:1', onclick: () => { if (edFull('belts', 'ceintures')) return; Lv.belts.push({ ...b, r: Math.round(b.r + b.w + 40) }); changed(false); selectThing({ kind: 'belt', i: Lv.belts.length - 1 }); } }, '⧉ Dupliquer'),
    el('button', { class: 'dan', style: 'flex:1', onclick: () => removeBelt(k) }, 'Supprimer')));
}

// --- Croiseurs ---
const CRU_MAX = 10; // (le niveau 88 en a 9 : une copie partagée doit les garder toutes)
const cruNote = c => [c.las ? 'laser' : '', c.ts > 0 ? `arrive après l’objectif ${c.ts}` : c.t0 > 0 ? `arrive à ${c.t0} s` : 'déjà là', c.out > 0 || c.te > 0 ? 'repart' : ''].filter(Boolean).join(' · ');
function addCru(at) {
  const Lv = EL(); if ((Lv.cru || []).length >= CRU_MAX) { edToast(`${CRU_MAX} croiseurs au plus par niveau`); return; }
  const [cx, cy] = at || [(W / 2 - ox) / scale, ((ED.top + ED.mapBottom) / 2 - oy) / scale], m = Math.floor(Math.random() * CRU_MODELS.length), [px, py] = at || freeSpot(Lv, cx, cy, 110);
  (Lv.cru = Lv.cru || []).push({ x: Math.round(px), y: Math.round(py), a: 0, len: 260, m, pal: Math.floor(Math.random() * CRU_PAL.length), sk: Math.floor(Math.random() * CRU_SKIN.length), sp: 8, t0: 0, out: 0, back: 0, las: false, lc: 0, lt: 3, li: 6 });
  changed(false); ED.fresh = true; selectThing({ kind: 'cru', i: Lv.cru.length - 1 }); edToast('Croiseur ajouté', 1200);
}
function dupCru(k) { const Lv = EL(); if (Lv.cru.length >= CRU_MAX) { edToast(`${CRU_MAX} croiseurs au plus par niveau`); return; } const c = Lv.cru[k], [x, y] = freeSpot(Lv, c.x, c.y + 120, c.len * 0.4); Lv.cru.push({ ...c, sd: c.sd ?? k, x: Math.round(x), y: Math.round(y) }); changed(false); selectThing({ kind: 'cru', i: Lv.cru.length - 1 }); }
function removeCru(k) {
  const Lv = EL(); if (!Lv.cru || !Lv.cru[k]) return; Lv.cru.forEach((c, j) => { if (j > k && c.sd === undefined) c.sd = j; }); Lv.cru.splice(k, 1); ED.sel = null; edDrop(); // (les suivants gardent leur aspect)
  const byC = s => s.type === 'cru' || (s.type === 'graze' && s.c !== undefined); // objectifs liés à un croiseur précis (détruire, frôler)
  const n0 = Lv.steps.length; Lv.steps = Lv.steps.filter(s => !byC(s) || s.c !== k).map(s => byC(s) && s.c > k ? { ...s, c: s.c - 1 } : s);
  if (!Lv.cru.length) { delete Lv.cru; Lv.steps = Lv.steps.filter(s => !byC(s)); }
  changed(false); renderPanel(); const g = n0 - Lv.steps.length; edToast(g ? 'Croiseur supprimé, avec son objectif · ↶ pour annuler' : 'Croiseur supprimé · ↶ pour annuler', 1800);
}
function focusCru(i, near) { const c = EL().cru[i]; edFocus(c.x, c.y, c.len / 2, near); }
function cruMenu(k, x, y) {
  const Lv = EL(), c = Lv.cru[k]; ED.sel = { kind: 'cru', i: k }; renderPanel();
  popMenu(x, y, CRU_LABEL[c.m], [['⚙️', 'Régler', () => selectThing({ kind: 'cru', i: k })], ['🔴', c.las ? 'Couper le laser' : 'Armer le laser', () => { c.las = !c.las; changed(false); renderPanel(); }], ['☠️', 'Objectif : le détruire', () => { if (edFull('steps', 'objectifs')) return; Lv.steps.push({ type: 'cru', c: k }); ED.newStep = true; changed(false); ED.sel = null; ED.tab = 'obj'; if (ED.sheet === 'min') ED.sheet = 'mid'; editorLayout(); renderPanel(); edToast('Objectif ajouté', 1200); }], '-', ['⧉', 'Dupliquer', () => dupCru(k)], ['🗑', 'Supprimer', () => removeCru(k), 'dan']]);
}
function panelCru(body, k, sub) {
  const Lv = EL(), c = Lv.cru[k], cur = key => key === 'sk' && c.sk === undefined ? CRU_MODELS[c.m].sk ?? (cruFromDef(c, k).seed >>> 7) % 6 : c[key], // (habillage pas encore choisi : celui qu'il a vraiment)
    pick = (label, names, key) => el('div', { class: 'row' }, el('label', {}, label), el('select', { onchange: e => { c[key] = +e.target.value; changed(false); renderPanel(); } }, names.map((t, i) => el('option', { value: i, selected: i === cur(key) }, t))));
  const sl = (label, lo, hi, st, key, f, re) => slider(label, lo, hi, st, c[key] || 0, f, v => { c[key] = v; changed(false); if (re) { clearTimeout(panelCru.t); panelCru.t = setTimeout(() => { if (ED.sel && ED.sel.kind === 'cru') renderPanel(); }, 500); } });
  selNav(sub, cruThumb(c, k), c.nom || CRU_LABEL[c.m], `croiseur ${k + 1} · ${cruNote(c)}`, (x, y) => cruMenu(k, x, y));
  const S = [];
  S.push(sec('cruBase', 'Croiseur', CRU_LABEL[c.m], el('div', { class: 'row' }, el('label', {}, 'Nom'), el('input', { type: 'text', value: c.nom || '', maxLength: 30, placeholder: 'ex. : le Veilleur', style: 'flex:1;min-width:0', onchange: e => { const v = e.target.value.trim().slice(0, 30); if (v) c.nom = v; else delete c.nom; changed(false); renderPanel(); } })),
    sl('Orientation', -180, 180, 1, 'a', v => `${v}°`), sl('Vitesse', 0, 150, 1, 'sp', v => v ? `${v} m/s` : 'immobile'), sl('Taille', 120, 470, 5, 'len', v => `${v} m`),
    toggle('Sans gravité', !!c.ng, 'ni lui ni ses morceaux ne sont attirés par les astres, les étoiles et les trous noirs', on => { if (on) c.ng = true; else delete c.ng; changed(false); }),
    el('div', { class: 'hint' }, 'Sur la carte : glisse-le pour le déplacer, poignée ⟳ pour l’orienter. Le solveur ne voit pas les croiseurs : essaie le niveau toi-même.')));
  S.push(sec('cruLook', 'Apparence', CRU_LABEL[c.m], pickStrip('cru', CRU_LABEL.map((t, m) => [m, cruThumb({ m, pal: 0, sk: 0 }, 0), t]), c.m, m => { c.m = m; changed(false); renderPanel(); }), pick('Couleurs', CRU_PAL_LABEL, 'pal'), pick('Habillage', CRU_SKIN, 'sk')));
  S.push(sec('cruLas', 'Tir laser', c.las ? `toutes les ${c.li} s` : 'non',
    toggle('Laser', c.las, 'droit devant ; il tue, et coupe les astres', on => { c.las = on; changed(false); renderPanel(); }),
    ...(c.las ? [toggle('Visée', c.aim ?? !!c.warn, 'ligne en pointillé juste avant chaque tir', on => { c.aim = on; changed(false); renderPanel(); }), pick('Couleur', ['Rouge', 'Vert', 'Orange', 'Bleu'], 'lc'), sl('Premier tir', 0, 30, 0.5, 'lt', v => `${v} s`), sl('Cadence', 1, 30, 0.5, 'li', v => `${Math.max(1, v)} s`)] : [])));
  const nS = Lv.steps.length, objOpts = (cur, first) => [el('option', { value: 0, selected: !cur }, first), ...Array.from({ length: Math.max(0, nS - 1) }, (_, n) => el('option', { value: n + 1, selected: cur === n + 1 }, `Après l’objectif ${n + 1}`))];
  const when = (label, key, first) => el('div', { class: 'row' }, el('label', {}, label), el('select', { onchange: e => { const v = +e.target.value; if (v) c[key] = v; else delete c[key]; if (key === 'te' && v) c.out = 0; changed(false); renderPanel(); } }, objOpts(c[key] || 0, first)));
  S.push(sec('cruHyp', 'Vitesse lumière', c.ts > 0 || c.t0 > 0 || c.out > 0 || c.te > 0 ? 'oui' : 'non',
    ...(nS > 1 ? [when('Arrive', 'ts', 'Selon le temps')] : []),
    sl(c.ts > 0 ? 'Délai' : 'Arrivée', 0, 60, 0.5, 't0', c.ts > 0 ? (v => v ? `${v} s après` : 'aussitôt') : (v => v ? `à ${v} s` : 'déjà là'), true),
    ...(nS > 1 ? [when('Repart', 'te', 'Selon le temps')] : []),
    ...(c.te > 0 ? [] : [sl(nS > 1 ? 'Au bout de' : 'Repart', 0, 60, 0.5, 'out', v => v ? `${v} s après son arrivée` : 'jamais', true)]),
    ...(c.out > 0 || c.te > 0 ? [sl('Revient', 0, 60, 0.5, 'back', v => v ? `${v} s plus tard` : 'jamais')] : []),
    ...(c.ts > 0 || c.t0 > 0 ? [toggle('Préavis d’arrivée', !!c.warn, 'son emplacement d’arrivée clignote 3,5 s avant', on => { if (c.aim === undefined) c.aim = !!c.warn; if (on) c.warn = true; else delete c.warn; changed(false); renderPanel(); })] : []),
    el('div', { class: 'hint' }, c.ts > 0 ? 'Il arrive quand l’objectif choisi est atteint (et le délai écoulé). Il revient toujours à sa place de départ, dans l’état où il était.' : 'Temps comptés à partir du décollage. Il revient toujours à sa place de départ, dans l’état où il était.')));
  pagesOf(body, sub, 'cru', S);
  body.append(el('div', { class: 'row', style: 'margin-top:4px' }, el('button', { style: 'flex:1', onclick: () => dupCru(k) }, '⧉ Dupliquer'), el('button', { class: 'dan', style: 'flex:1', onclick: () => removeCru(k) }, 'Supprimer')));
}
// dessin sur la carte (images gardées en mémoire)
const cruPrev = new Map();
function cruPreview(c, k) { // (k : sa place dans la liste, qui fait le dessin de ses tôles et son habillage par défaut, comme dans le jeu)
  const key = [c.m, c.pal, c.sk, c.sd ?? k].join(); let q = cruPrev.get(key);
  if (!q) { if (cruPrev.size > 40) cruPrev.clear(); q = cruFromDef({ ...c, len: 300 }, k); cruBuild(q); infCruAll.splice(infCruAll.indexOf(q.cv), 1); cruPrev.set(key, q); } // (image à part : le jeu ne la libère pas)
  return q;
}
const cruW = c => c.len * CRU_MODELS[c.m].wr;
function drawEdCru(Lv, sel) {
  (Lv.cru || []).forEach((c, k) => {
    const q = cruPreview(c, k), on = sel && sel.kind === 'cru' && sel.i === k, w = cruW(c), a = c.a * Math.PI / 180;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(a);
    if (c.las) { ctx.strokeStyle = `rgba(${CRU_LASER[c.lc || 0]},${on ? 0.7 : 0.35})`; ctx.lineWidth = 1.5 / scale; ctx.setLineDash([7 / scale, 6 / scale]); ctx.beginPath(); ctx.moveTo(c.len / 2, 0); ctx.lineTo(c.len / 2 + 2600, 0); ctx.stroke(); ctx.setLineDash([]); }
    ctx.globalAlpha = c.t0 > 0 || c.ts > 0 ? 0.6 : 1; ctx.imageSmoothingEnabled = true; ctx.drawImage(q.cv, -c.len / 2, -w / 2, c.len, w); ctx.globalAlpha = 1;
    if (on || c.t0 > 0 || c.ts > 0) { ctx.strokeStyle = on ? '#ffd60a' : 'rgba(255,255,255,.4)'; ctx.lineWidth = (on ? 2 : 1.2) / scale; if (!on) ctx.setLineDash([5 / scale, 5 / scale]); const e = 5 / scale; ctx.strokeRect(-c.len / 2 - e, -w / 2 - e, c.len + 2 * e, w + 2 * e); ctx.setLineDash([]); }
    ctx.restore();
    if (c.t0 > 0 || c.out > 0 || c.ts > 0 || c.te > 0) { ctx.font = `600 ${11 / scale}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText([c.ts > 0 ? `⇢ obj. ${c.ts}${c.t0 > 0 ? ` + ${c.t0} s` : ''}` : c.t0 > 0 ? `⇢ ${c.t0} s` : '', c.te > 0 ? `⇠ obj. ${c.te}` : c.out > 0 ? `⇠ ${c.out} s` : ''].filter(Boolean).join('  '), c.x, c.y + Math.max(w / 2, c.len / 2 * Math.abs(Math.sin(a))) + 16 / scale); }
  });
}
function cruAt(Lv, x, y, tol) { for (let k = (Lv.cru || []).length - 1; k >= 0; k--) { const c = Lv.cru[k], a = c.a * Math.PI / 180, dx = x - c.x, dy = y - c.y; if (Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < c.len / 2 + tol && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < cruW(c) / 2 + tol) return k; } return -1; }

function addBelt(i) {
  if (!EL().planets[i] || edFull('belts', 'ceintures')) return;
  const Lv = EL(), p = Lv.planets[i], others = (Lv.belts || []).filter(b => b.p === i);
  const r0 = others.length ? Math.max(...others.map(b => b.r + b.w)) + 50 : Math.round(p.r * 2.2 + 40);
  (Lv.belts = Lv.belts || []).push({ p: i, r: Math.round(r0), w: 36 });
  changed(false); selectThing({ kind: 'belt', i: Lv.belts.length - 1 });
}
function removeBelt(k) {
  const Lv = EL(); if (!Lv.belts || !Lv.belts[k]) return; const host = Lv.belts[k].p; edDrop();
  Lv.belts.splice(k, 1); if (!Lv.belts.length) delete Lv.belts;
  changed(false); selectThing({ kind: 'body', i: host });
}

// ajout : à un endroit (appui long dans le vide) ou au milieu de la vue
function addBody(kind, at) {
  const Lv = EL();
  const [cx, cy] = at || [(W / 2 - ox) / scale, ((ED.top + ED.mapBottom) / 2 - oy) / scale];
  if (edFull('planets', 'astres')) return;
  let p; const put = r => { const [x, y] = at || freeSpot(Lv, cx, cy, r); return { x: Math.round(x), y: Math.round(y), r }; };
  if (kind === 'star') p = { type: 'soleil', star: true, ...put(120) };
  else if (kind === 'planet') p = { type: ['mars', 'terre', 'venus', 'neptune', 'mercure'][Math.floor(Math.random() * 5)], ...put(70) };
  else { // lune : autour de l'astre choisi, ou du plus proche
    let par = ED.sel && ED.sel.kind === 'body' ? ED.sel.i : -1;
    if (par < 0) par = Lv.planets.reduce((a, q, i) => a < 0 || hyp(q.x - cx, q.y - cy) < hyp(Lv.planets[a].x - cx, Lv.planets[a].y - cy) ? i : a, -1);
    if (par < 0) return;
    return addMoon(par, at);
  }
  Lv.planets.push(p);
  changed(true); ED.fresh = true; selectThing({ kind: 'body', i: Lv.planets.length - 1 });
  edToast(`${p.star ? 'Étoile' : 'Planète'} ajoutée`, 1200);
}
// place libre la plus proche d'un point : un nouvel élément ne se pose jamais exactement sur un autre
function freeSpot(Lv, cx, cy, r, gap = 30) {
  const free = (x, y) => Lv.planets.every(q => hyp(q.x - x, q.y - y) > q.r + r + gap) && (Lv.cru || []).every(c => hyp(c.x - x, c.y - y) > c.len * 0.4 + r);
  for (let d = 0; d < 1600; d += 40) for (let k = 0, n = d ? Math.ceil(d / 25) : 1; k < n; k++) { const a = -Math.PI / 2 + k / n * 2 * Math.PI, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if ((d < 800 ? x > r && x < WORLD_W - r && y > r && y < worldH(Lv) - r : true) && free(x, y)) return [x, y]; }
  return [cx, cy];
}
// place libre autour d'un astre : [angle, distance]
function freeOrbit(Lv, par, r, d0, a0 = 0) {
  const q = Lv.planets[par], sib = Lv.planets.filter(p => p.orbit && p.orbit.p === par);
  for (let d = d0, t = 0; t < 8; t++, d += r * 2 + 30) for (let k = 0; k < 8; k++) { const a = a0 + k * Math.PI / 4, x = q.x + Math.cos(a) * d, y = q.y + Math.sin(a) * d; if (sib.every(p => hyp(p.x - x, p.y - y) > p.r + r + 8)) return [a, d]; }
  return [a0, d0];
}
function addMoon(par, at) {
  const Lv = EL(), q = Lv.planets[par]; if (!q || edFull('planets', 'astres')) return;
  let a0 = at ? Math.atan2(at[1] - q.y, at[0] - q.x) : 0, d = at ? Math.max(q.r + 60, hyp(at[0] - q.x, at[1] - q.y)) : q.r * 2 + 60; const mr = Math.max(14, Math.min(45, Math.round(q.r * 0.3)));
  if (!at) [a0, d] = freeOrbit(Lv, par, mr, d);
  const p = { type: 'lune', r: mr, x: 0, y: 0, orbit: { p: par, d: Math.round(d), a0: +a0.toFixed(4), dir: 1 } };
  Lv.planets.push(p); placeMoon(Lv, Lv.planets.length - 1);
  changed(true); ED.fresh = true; selectThing({ kind: 'body', i: Lv.planets.length - 1 });
  edToast('Lune ajoutée', 1200);
}
function dupBody(i) {
  if (!EL().planets[i] || edFull('planets', 'astres')) return;
  const Lv = EL(), c = JSON.parse(ser(Lv.planets[i]));
  if (c.orbit) { const [a, d] = freeOrbit(Lv, c.orbit.p, c.r, c.orbit.d, c.orbit.a0 + Math.PI); c.orbit.a0 = +Math.atan2(Math.sin(a), Math.cos(a)).toFixed(4); c.orbit.d = Math.round(d); } else [c.x, c.y] = freeSpot(Lv, c.x + c.r * 2 + 40, c.y, c.r).map(Math.round);
  delete c.name;
  Lv.planets.push(c); const j = Lv.planets.length - 1;
  if (c.orbit) placeMoon(Lv, j);
  for (const b of (Lv.belts || []).filter(b => b.p === i)) if (Lv.belts.length < ED_MAX.belts) Lv.belts.push({ ...b, p: j }); // ses ceintures aussi
  changed(true); selectThing({ kind: 'body', i: j }); edToast('Astre dupliqué', 1200);
}
function zoneAt(at) {
  if (edFull('steps', 'objectifs')) return;
  const Lv = EL(), [x, y] = at || [(W / 2 - ox) / scale, ((ED.top + ED.mapBottom) / 2 - oy) / scale];
  Lv.steps.push({ type: 'zone', x: Math.round(x), y: Math.round(y), r: 80 }); ED.newStep = true;
  changed(false); selectThing({ kind: 'zone', i: Lv.steps.length - 1 });
}
// recentre la vue sur un astre (s'il est hors de l'écran)
function focusOn(i, near) {
  const B0 = snapshot(EL(), 0), b = B0[i]; if (!b) return;
  edFocus(b.x, b.y, b.r, near);
}

// i est-il en orbite (directement ou non) autour de j ?
function isUnder(Lv, i, j) {
  for (let k = i, n = 0; Lv.planets[k] && Lv.planets[k].orbit && n < 20; n++) { k = Lv.planets[k].orbit.p; if (k === j) return true; }
  return false;
}
// replace tout ce qui tourne (directement ou non) autour de l'astre i
function placeTree(Lv, i, n = 0) {
  if (n > 10) return;
  Lv.planets.forEach((m, k) => { if (m.orbit && m.orbit.p === i && k !== i) { placeMoon(Lv, k); placeTree(Lv, k, n + 1); } });
}
// position de départ (x, y) d'une lune d'après son orbite
function placeMoon(Lv, i) {
  const p = Lv.planets[i], q = Lv.planets[p.orbit.p];
  p.orbit.d = Math.max(q.r + p.r + 15, p.orbit.d);
  p.x = Math.round(q.x + Math.cos(p.orbit.a0) * p.orbit.d); p.y = Math.round(q.y + Math.sin(p.orbit.a0) * p.orbit.d);
}

function removeBody(i) {
  const Lv = EL(); if (!Lv.planets[i]) return; edDrop();
  if (Lv.planets.filter(p => !p.star && !p.orbit).length <= 1 && !Lv.planets[i].star && !Lv.planets[i].orbit) { alertBox('Il faut garder au moins une planète fixe pour le départ.'); return; }
  const gone = new Set([i]);
  for (let pass = 0; pass < 10; pass++) Lv.planets.forEach((p, k) => { if (p.orbit && gone.has(p.orbit.p)) gone.add(k); });
  const map = {}; let n = 0;
  Lv.planets.forEach((p, k) => { if (!gone.has(k)) map[k] = n++; });
  Lv.planets = Lv.planets.filter((p, k) => !gone.has(k));
  Lv.planets.forEach(p => { if (p.orbit) p.orbit.p = map[p.orbit.p]; });
  if (Lv.belts) { Lv.belts = Lv.belts.filter(b => map[b.p] !== undefined).map(b => ({ ...b, p: map[b.p] })); if (!Lv.belts.length) delete Lv.belts; }
  if (Lv.ev) { Lv.ev = Lv.ev.filter(e => map[e.i] !== undefined && (e.k !== 'libre' || map[e.to] !== undefined) && (e.k !== 'trou' || map[e.j] !== undefined)).map(e => ({ ...e, i: map[e.i], ...(e.k === 'libre' ? { to: map[e.to] } : {}), ...(e.k === 'trou' ? { j: map[e.j] } : {}) })); if (!Lv.ev.length) delete Lv.ev; }
  const keep = Lv.steps.map(s => s.p === undefined || map[s.p] !== undefined), rank = []; let r = 0; keep.forEach((k, j) => { rank[j + 1] = k ? ++r : 0; });
  if (keep.some(k => !k)) stepsRemap(Lv, j => rank[j] || 0); // (messages radio, croiseurs, ciel et événements liés à un objectif supprimé)
  const n0 = Lv.steps.length; Lv.steps = Lv.steps.filter(s => s.p === undefined || map[s.p] !== undefined).map(s => s.p === undefined ? s : { ...s, p: map[s.p] });
  const ng = n0 - Lv.steps.length, also = [gone.size > 1 ? `${gone.size - 1} astre${gone.size > 2 ? 's' : ''} en orbite` : '', ng ? `${ng} objectif${ng > 1 ? 's' : ''}` : ''].filter(Boolean).join(' et ');
  Lv.start.p = map[Lv.start.p] !== undefined ? map[Lv.start.p] : -1;
  fixStart(Lv);
  ED.sel = null;
  changed(true); edTextures(); edSee(); renderPanel();
  edToast(`Astre supprimé${also ? `, avec ${also}` : ''} · ↶ pour annuler`, 2200);
}

// le départ doit être sur une planète fixe (ni étoile, ni lune)
const startOk = (Lv, i) => i >= 0 && Lv.planets[i] && !Lv.planets[i].star && !Lv.planets[i].orbit;
function fixStart(Lv) { if (!startOk(Lv, Lv.start.p)) Lv.start.p = Lv.planets.findIndex((p, i) => startOk(Lv, i)); }

// ===== Menus au doigt =====
// appui long sur un astre : ce qu'on fait le plus souvent avec lui
function bodyMenu(i, x, y) {
  const Lv = EL(), p = Lv.planets[i];
  ED.sel = { kind: 'body', i }; renderPanel();
  const goal = (type, extra = {}) => { if (edFull('steps', 'objectifs')) return; Lv.steps.push({ type, p: i, ...extra }); ED.newStep = true; changed(false); ED.tab = 'obj'; if (ED.sheet === 'min') ED.sheet = 'mid'; editorLayout(); renderPanel(); edToast('Objectif ajouté', 1200); };
  popMenu(x, y, `${p.name || TYPE_LABEL[p.type]} (${i + 1})`, [
    ['⚙️', 'Régler', () => selectThing({ kind: 'body', i })],
    ['🌙', 'Ajouter une lune', () => addMoon(i)],
    ['⭕', 'Ajouter une ceinture', () => addBelt(i)],
    ['💍', hasRings(p) ? 'Retirer les anneaux' : 'Ajouter des anneaux', () => { if (hasRings(p)) p.ring = false; else p.ring = p.type === 'saturne' ? true : '#d6c496'; if (p.ring === true) delete p.ring; changed(false); renderPanel(); }],
    !p.star ? ['☄️', p.loose ? 'Rendre fixe' : 'Rendre détachable', () => { if (p.loose) delete p.loose; else p.loose = true; changed(false); renderPanel(); }] : null,
    startOk(Lv, i) && i !== Lv.start.p ? ['🚀', 'Partir d’ici', () => { Lv.start = { p: i, a: -1.5708 }; changed(false); renderPanel(); }] : null,
    '-',
    !p.star ? ['🛬', 'Objectif : s’y poser', () => goal('land')] : null,
    ['🔄', 'Objectif : en faire le tour', () => goal('orbit', { n: 1 })],
    !p.star ? ['💥', 'Objectif : le percuter', () => goal('hit')] : ['🍽️', 'Objectif : la nourrir', () => goal('feed')],
    !p.star ? ['☠️', 'Objectif : le détruire', () => goal('kill')] : null,
    ['💫', 'Objectif : le frôler', () => goal('graze', { d: 40 })],
    '-',
    ['⧉', 'Dupliquer', () => dupBody(i)],
    ['🗑', 'Supprimer', () => removeBody(i), 'dan'],
  ]);
}
// appui long dans le vide (ou bouton ＋) : ajouter à cet endroit
function addMenu(x, y) {
  const Lv = EL(), at = [(x - ox) / scale, (y - oy) / scale];
  const near = Lv.planets.reduce((a, q, i) => a < 0 || hyp(q.x - at[0], q.y - at[1]) < hyp(Lv.planets[a].x - at[0], Lv.planets[a].y - at[1]) ? i : a, -1);
  popMenu(x, y, 'Ajouter ici', [
    ['🪐', 'Planète', () => addBody('planet', at)],
    ['☀️', 'Étoile', () => addBody('star', at)],
    near >= 0 ? ['🌙', `Lune autour de ${bodyLabel(Lv, near)}`, () => addMoon(near, at)] : null,
    ['🎯', 'Zone d’objectif', () => zoneAt(at)],
    ['🛸', 'Croiseur', () => addCru(at)],
  ]);
}
// appui long sur une zone d'objectif
function zoneMenu(k, x, y) {
  const Lv = EL();
  ED.sel = { kind: 'zone', i: k }; renderPanel();
  popMenu(x, y, `Zone ${k + 1}`, [
    ['⚙️', 'Régler', () => selectThing({ kind: 'zone', i: k })],
    ['⧉', 'Dupliquer', () => { if (edFull('steps', 'objectifs')) return; const s = Lv.steps[k]; Lv.steps.push({ ...s, x: s.x + s.r * 2 + 30 }); changed(false); selectThing({ kind: 'zone', i: Lv.steps.length - 1 }); }],
    ['🗑', 'Supprimer', () => { Lv.steps.splice(k, 1); ED.sel = null; changed(false); renderPanel(); }, 'dan'],
  ]);
}

// --- Objectifs ---
const STEP_TXT = { zone: 'Rester 5 s dans la zone', land: 'Se poser sur', orbit: 'Tour de', hit: 'Percuter', feed: 'Nourrir', cru: 'Détruire', kill: 'Détruire', hold: 'Rester en vol', speed: 'Atteindre', graze: 'Frôler' };
function panelSteps(body, sub) {
  const Lv = EL();
  const first = Lv.planets.findIndex((p, i) => !p.star && i !== Lv.start.p), star = Lv.planets.findIndex(p => p.star);
  const add = st => { if (edFull('steps', 'objectifs')) return; Lv.steps.push(st); ED.newStep = true; changed(false); renderPanel(); };
  const strip = el('div', { class: 'strip' },
    el('button', { onclick: () => zoneAt() }, el('b', {}, '🎯'), 'Zone'),
    el('button', { onclick: () => add({ type: 'land', p: first >= 0 ? first : Lv.start.p }) }, el('b', {}, '🛬'), 'Se poser'),
    el('button', { onclick: () => add({ type: 'orbit', p: first >= 0 ? first : 0, n: 1 }) }, el('b', {}, '🔄'), 'Tour'),
    el('button', { disabled: first < 0, onclick: () => add({ type: 'hit', p: first }) }, el('b', {}, '💥'), 'Percuter'),
    el('button', { disabled: star < 0, onclick: () => add({ type: 'feed', p: star }) }, el('b', {}, '🍽️'), 'Nourrir'),
    el('button', { disabled: !(Lv.cru || []).length, onclick: () => add({ type: 'cru', n: 1 }) }, el('b', {}, '🛸'), 'Croiseur'),
    el('button', { disabled: first < 0, onclick: () => add({ type: 'kill', p: first }) }, el('b', {}, '☠️'), 'Détruire'),
    el('button', { onclick: () => add({ type: 'graze', p: first >= 0 ? first : 0, d: 40 }) }, el('b', {}, '💫'), 'Frôler'),
    el('button', { onclick: () => add({ type: 'speed', v: 100 }) }, el('b', {}, '💨'), 'Vitesse'),
    el('button', { onclick: () => add({ type: 'hold', t: 20 }) }, el('b', {}, '⏱'), 'En vol'));
  strip.dataset.k = 'obj'; sub.append(strip);
  body.append(el('div', { class: 'hint' }, Lv.steps.length ? 'À réussir dans l’ordre.' : 'Touche une icône ci-dessus pour ajouter un objectif (ou appui long sur un astre de la carte).'));
  Lv.steps.forEach((s, k) => {
    const on = ED.sel && ED.sel.kind === 'zone' && ED.sel.i === k;
    const row = el('div', { class: 'step' + (on ? ' on' : '') }, el('b', {}, `${k + 1}`));
    if (s.type === 'zone') row.append(el('button', { class: 't', style: 'text-align:left;background:none;border:0;padding:0', onclick: () => { selectThing({ kind: 'zone', i: k }); focusZone(k); } }, `🎯 ${STEP_TXT.zone}`));
    else {
      row.append(el('span', { class: 't' }, STEP_TXT[s.type]));
      const pick = (key, vals, txt, fl) => row.append(el('select', { style: `flex:${fl}`, onchange: e => { s[key] = +e.target.value; changed(false); } }, (vals.includes(s[key]) ? vals : [...vals, s[key]].sort((a, b) => a - b)).map(v => el('option', { value: v, selected: v === s[key] }, txt(v)))));
      if (s.p !== undefined) row.append(el('select', { style: 'flex:1.5', onchange: e => { s.p = +e.target.value; changed(false); } }, bodyOptions(Lv, s.p, q => stepOk({ planets: [q] }, { type: s.type, p: 0 }))));
      if (s.type === 'cru') { const n = Lv.cru.length; // n'importe lesquels (1 à tous), ou un croiseur précis
        row.append(el('select', { style: 'flex:2', onchange: e => { const v = e.target.value; if (v[0] === 'c') { s.c = +v.slice(1); delete s.n; } else { s.n = +v; delete s.c; } changed(false); } },
          Array.from({ length: n }, (_, q) => el('option', { value: String(q + 1), selected: s.c === undefined && s.n === q + 1 }, q + 1 === n && n > 1 ? `les ${n} croiseurs` : q ? `${q + 1} croiseurs` : 'un croiseur')),
          Lv.cru.map((c, q) => el('option', { value: 'c' + q, selected: s.c === q }, c.nom || `croiseur ${q + 1} (${CRU_LABEL[c.m]})`)))); }
      if (s.type === 'hold') pick('t', [5, 10, 15, 20, 30, 45, 60, 90, 120], v => `${v} s`, 1);
      if (s.type === 'speed') pick('v', [50, 75, 100, 125, 150, 200, 250, 300], v => `${v} m/s`, 1);
      if (s.type === 'graze' && s.c !== undefined) row.append(el('select', { style: 'flex:1.5', onchange: e => { s.c = +e.target.value; changed(false); } }, Lv.cru.map((c, q) => el('option', { value: q, selected: s.c === q }, c.nom || `croiseur ${q + 1} (${CRU_LABEL[c.m]})`))));
      if (s.type === 'graze') pick('d', [15, 25, 40, 60, 100], v => `${v} m`, 1.1);
      if (s.type === 'orbit') row.append(el('select', { style: 'flex:.7', onchange: e => { s.n = +e.target.value; changed(false); } }, [1, 2, 3, 4, 5].map(n => el('option', { value: n, selected: n === s.n }, `× ${n}`))));
    }
    row.append(el('button', { disabled: k === 0, onclick: () => { [Lv.steps[k - 1], Lv.steps[k]] = [Lv.steps[k], Lv.steps[k - 1]]; stepsRemap(Lv, j => j === k ? k + 1 : j === k + 1 ? k : j); ED.sel = null; ED.radOpen = -1; changed(false); renderPanel(); } }, '↑'));
    row.append(el('button', { class: 'dan', onclick: () => { Lv.steps.splice(k, 1); stepsRemap(Lv, j => j <= k ? j : j === k + 1 ? 0 : j - 1); ED.sel = null; ED.radOpen = -1; changed(false); renderPanel(); } }, '×'));
    body.append(row);
    if (s.type === 'zone' && on) body.append(slider('Taille', 30, 300, 1, s.r, v => `${v} m`, v => { s.r = v; changed(false); }));
    body.append(stepTimeline(Lv, k + 1)); // ce qui se passe pendant cet objectif, puis une fois réussi : messages radio, croiseurs
  });
  if (!Lv.steps.length) body.append(el('div', { class: 'ko' }, 'Aucun objectif : ajoutes-en au moins un.'));
  if (!(Lv.cru || []).length) body.append(el('div', { class: 'hint' }, 'Pour l’objectif « Croiseur », pose d’abord un croiseur (onglet Astres).'));
  if (Lv.steps.length) body.append(el('div', { class: 'hint' }, '📻 Sous chaque objectif, dans l’ordre : les messages radio « pendant » (dès qu’il commence), puis ceux « une fois réussi » (après le dernier : à la victoire) et les croiseurs qui arrivent ou repartent. Un message vide n’est pas diffusé.'));
}
// messages radio : pendant un objectif (dès qu'il commence) ou une fois réussi (après le dernier : à la victoire)
const RADIO_MAX = 20, RADIO_LEN = 240;
// objectifs déplacés ou supprimés : les messages radio et les arrivées / départs des croiseurs suivent leur objectif
// (f : ancien rang → nouveau rang, 0 s'il n'existe plus ; un croiseur lié à un objectif supprimé se cale sur celui d'avant)
function stepsRemap(Lv, f) {
  if (Lv.radio) { Lv.radio = Lv.radio.filter(m => f(m.n) > 0); for (const m of Lv.radio) m.n = f(m.n); if (!Lv.radio.length) delete Lv.radio; }
  const g = j => { while (j > 0 && !f(j)) j--; return j ? f(j) : 0; }; // (objectif supprimé : à celui d'avant)
  if (Lv.sky2) Lv.sky2[0] = g(Lv.sky2[0]);
  for (const e of Lv.ev || []) e.s = g(e.s);
  for (const c of Lv.cru || []) for (const k of ['ts', 'te']) if (c[k] > 0) { let j = c[k]; while (j > 0 && !f(j)) j--; if (j) c[k] = f(j); else delete c[k]; }
}
function stepTimeline(Lv, n) {
  const R = Lv.radio || [], nS = Lv.steps.length, box = el('div', { class: 'sub' });
  const card = i => { const m = R[i];
    if (ED.radOpen !== i) return el('button', { class: 'rad', onclick: () => { ED.radOpen = i; renderPanel(); } },
      el('span', { style: `color:${m.c};font-weight:700;flex:none` }, `📻 ${m.who || 'RADIO'}`), el('span', { class: 'rt' }, m.txt.trim() || '(vide : pas diffusé)'), el('small', {}, m.dl ? `+${m.dl} s` : ''));
    return el('div', { class: 'radE' },
      el('select', { style: 'flex:1;min-width:0', onchange: e => { const v = e.target.value; m.w = v[0]; m.n = +v.slice(1); edited(); renderPanel(); } },
        Array.from({ length: nS }, (_, q) => [['p', `Pendant l’objectif ${q + 1}`], ['a', `Objectif ${q + 1} réussi${q + 1 === nS ? ' (victoire)' : ''}`]].map(([w, t]) => el('option', { value: w + (q + 1), selected: m.w === w && m.n === q + 1 }, t))).flat()),
      el('button', { onclick: () => { ED.radOpen = -1; renderPanel(); } }, 'OK'),
      el('button', { class: 'dan', onclick: () => { R.splice(i, 1); if (!R.length) delete Lv.radio; ED.radOpen = -1; edited(); renderPanel(); } }, '×'),
      el('div', { class: 'row', style: 'width:100%;gap:6px' },
        el('input', { type: 'text', value: m.who, maxlength: 24, placeholder: 'Nom', style: `flex:1;min-width:0;font-weight:700;color:${m.c}`, oninput: e => { m.who = e.target.value; }, onchange: e => { m.who = e.target.value.trim().slice(0, 24) || 'RADIO'; e.target.value = m.who; edited(); } }),
        el('input', { type: 'color', value: m.c, oninput: e => { m.c = e.target.value; e.target.previousSibling.style.color = m.c; }, onchange: () => edited() })),
      el('textarea', { maxlength: RADIO_LEN, placeholder: 'Message', style: 'width:100%;min-height:64px;font:16px system-ui,-apple-system,sans-serif;color:#fff;background:#1c1c20;border:1px solid rgba(255,255,255,.25);padding:8px;border-radius:10px;box-sizing:border-box', oninput: e => { m.txt = e.target.value; }, onchange: e => { m.txt = e.target.value.slice(0, RADIO_LEN); edited(); } }, m.txt),
      el('div', { style: 'width:100%' }, slider('Délai', 0, 30, 0.5, m.dl || 0, v => v ? `${v} s après` : 'aussitôt', v => { m.dl = v; edited(); })));
  };
  const of = w => R.map((m, i) => i).filter(i => R[i].w === w && R[i].n === n).sort((a, b) => (R[a].dl || 0) - (R[b].dl || 0));
  for (const i of of('p')) box.append(card(i));
  const done = of('a'), cru = (Lv.cru || []).map((c, i) => [c, i]).filter(([c]) => c.ts === n || c.te === n);
  if (done.length || cru.length) box.append(el('div', { class: 'hint', style: 'margin:2px 0 0' }, n === nS ? '✓ Réussi : victoire' : `✓ Objectif ${n} réussi`));
  for (const i of done) box.append(card(i));
  for (const [c, i] of cru) box.append(el('button', { class: 'ev', onclick: () => { selectThing({ kind: 'cru', i }); focusCru(i); } },
    `🛸 ${c.nom ? (c.nom.charAt(0).toUpperCase() + c.nom.slice(1)) : `Croiseur ${i + 1} (${CRU_LABEL[c.m]})`} ${c.ts === n ? 'arrive' : 'repart'}`, el('small', {}, c.ts === n && c.t0 > 0 ? `+${c.t0} s` : '')));
  box.append(el('button', { class: 'addR', disabled: R.length >= RADIO_MAX, onclick: () => { (Lv.radio = Lv.radio || []).push({ w: 'p', n, dl: 0, who: 'ORION', c: '#9ad8ff', txt: '' }); ED.radOpen = Lv.radio.length - 1; edited(); renderPanel(); } }, '＋ 📻 Message radio'));
  return box;
}
function focusZone(k) {
  const s = EL().steps[k]; edFocus(s.x, s.y, s.r, false);
}

// --- Niveau ---
function panelLevel(body, sub) {
  const Lv = EL(), dm = defaultMargins(ED.cur, ED.levels.length), mg = Lv.margins || dm, S = [], G = [];
  G.push(el('div', { class: 'row' }, el('label', {}, 'Nom'), el('input', { type: 'text', value: Lv.name || '', maxLength: 40, onchange: e => { Lv.name = e.target.value.trim() || 'Sans nom'; edited(); } })));
  G.push(el('div', { class: 'row' }, el('label', {}, 'Ciel'),
    el('select', { onchange: e => { if (e.target.value) Lv.sky = e.target.value; else delete Lv.sky; edited(); } },
      [['', 'Espace noir'], ['hasard', 'Au hasard'], ...Object.entries(SKY).map(([k, t]) => [k, t.name])].map(([k, t]) => el('option', { value: k, selected: k === (Lv.sky || '') }, t)))));
  G.push(el('div', { class: 'row' }, el('label', {}, 'Départ'),
    el('select', { onchange: e => { Lv.start.p = +e.target.value; changed(false); } }, bodyOptions(Lv, Lv.start.p, (q, i) => startOk(Lv, i)))));
  G.push(el('div', { class: 'hint' }, 'Glisse la fusée sur la carte pour choisir l’endroit exact du départ.'));
  // taille de la carte : l'espace ajouté (ou retiré) est au-dessus, tout le niveau se décale d'autant
  G.push(el('div', { class: 'row' }, el('label', {}, 'Carte'),
    el('select', { onchange: e => { const h = +e.target.value, dy = h - worldH(Lv);
      if (h > WORLD_H) Lv.h = h; else delete Lv.h;
      Lv.planets.forEach(p => { p.y += dy; }); Lv.steps.forEach(s => { if (s.type === 'zone') s.y += dy; }); (Lv.cru || []).forEach(c => { c.y += dy; });
      changed(false); fitView(); renderPanel(); } },
      MAP_H.map((h, k) => el('option', { value: h, selected: h === worldH(Lv) }, k ? `Grand voyage × ${k + 1} (${h} m de haut)` : `Normale (${h} m de haut)`)))));
  // histoire : carte d'ouverture (comme les niveaux 61 à 100) ; les messages radio sont sous les objectifs
  S.push(sec('story', 'Histoire', Lv.intro ? 'carte d’ouverture' : 'aucune',
    el('div', { class: 'row' }, el('label', {}, 'Secteur'), el('input', { type: 'text', value: Lv.sector || '', maxLength: 30, placeholder: 'ex. Acte V · La Ruche', onchange: e => { const v = e.target.value.trim().slice(0, 30); if (v) Lv.sector = v; else delete Lv.sector; edited(); } })),
    el('textarea', { maxlength: INTRO_LEN, placeholder: 'Texte d’ouverture (affiché à l’entrée du niveau, avant le décollage)', style: 'width:100%;min-height:84px;font:16px system-ui,-apple-system,sans-serif;color:#fff;background:#1c1c20;border:1px solid rgba(255,255,255,.25);padding:8px;border-radius:10px;box-sizing:border-box',
      onchange: e => { const v = e.target.value.slice(0, INTRO_LEN); if (v.trim()) Lv.intro = v; else delete Lv.intro; edited(); } }, Lv.intro || ''),
    el('div', { class: 'hint' }, 'Le secteur et le nom du niveau s’affichent au-dessus du texte. Messages radio et message de victoire : onglet Objectifs.')));
  // ciel qui change en cours de niveau (comme l'aube du niveau 80)
  const s2 = Lv.sky2 || null;
  S.push(sec('sky2', 'Changement de ciel', s2 ? `${SKY[s2[1]] ? SKY[s2[1]].name : '?'} · objectif ${s2[0]}` : 'non',
    el('div', { class: 'row' }, el('label', {}, 'Nouveau ciel'),
      el('select', { onchange: e => { const v = e.target.value; if (v) Lv.sky2 = [s2 ? s2[0] : 1, v, s2 ? s2[2] : 0]; else delete Lv.sky2; edited(); renderPanel(); } },
        [['', 'Aucun'], ...Object.entries(SKY).map(([k, t]) => [k, t.name])].map(([k, t]) => el('option', { value: k, selected: k === (s2 ? s2[1] : '') }, t)))),
    s2 ? el('div', { class: 'row' }, el('label', {}, 'Quand'),
      el('select', { onchange: e => { s2[0] = +e.target.value; edited(); } }, Array.from({ length: Lv.steps.length + 1 }, (_, q) => el('option', { value: q, selected: q === s2[0] }, q ? `Objectif ${q} réussi` : 'Au décollage')))) : null,
    s2 ? slider('Fondu', 0, 20, 0.5, s2[2] || 0, v => v ? `${v} s` : 'net', v => { s2[2] = v; edited(); }) : null));
  // vitesse de rotation des ceintures (niveaux 61 à 80 : plus vives)
  if ((Lv.belts || []).length) G.push(slider('Ceintures', 0.2, 6, 0.1, Lv.bk || 1, v => `vitesse × ${v.toFixed(1)}`, v => { if (Math.abs(v - 1) < 0.05) delete Lv.bk; else Lv.bk = +v.toFixed(1); changed(false); }));
  S.push(panelEvents(Lv));
  G.push(toggle('Règles classiques', Lv.classic === true, 'comme les niveaux 1 à 40 : sans jauge Gamma, astres en orbite sans collision', on => { if (on) Lv.classic = true; else delete Lv.classic; edited(); }));
  const loose = allLoose(Lv);
  G.push(el('div', { class: 'row' },
    el('button', { style: 'flex:1', onclick: () => { Lv.planets.forEach(p => { if (p.star) return; if (loose) delete p.loose; else p.loose = true; }); changed(false); renderPanel(); } }, loose ? 'Tout rendre fixe' : 'Tout rendre détachable')));
  S.push(sec('fuel', 'Gaz et chrono', `${Lv.fuel ?? '—'} · ${Lv.time ?? '—'} s`,
    slider('Marge gaz', 2, 4, 0.05, mg.fuel, v => `× ${v.toFixed(2)}`, v => { Lv.margins = { ...(Lv.margins || dm), fuel: +v.toFixed(2) }; changed(false); }),
    slider('Marge chrono', 1.05, 2, 0.05, mg.time, v => `× ${v.toFixed(2)}`, v => { Lv.margins = { ...(Lv.margins || dm), time: +v.toFixed(2) }; changed(false); }),
    el('div', { class: 'hint' }, 'Calculés par « Vérifier » : gaz = gaz minimum × marge ; chrono = meilleur temps avec la moitié du gaz × marge.'),
    el('div', { class: 'row' }, el('label', {}, 'Gaz à la main'),
      el('input', { type: 'number', inputMode: 'decimal', min: 0.5, max: 500, step: 0.5, value: Lv.fuel ?? '', placeholder: '—', onchange: e => setMan('fuel', e.target.value, 0.5, 500) })),
    el('div', { class: 'row' }, el('label', {}, 'Chrono (s)'),
      el('input', { type: 'number', inputMode: 'numeric', min: 1, max: 2000, step: 1, value: Lv.time ?? '', placeholder: '—', onchange: e => setMan('time', e.target.value, 1, 2000) })),
    el('div', { class: 'hint' }, 'Pour un niveau que le solveur ne sait pas résoudre : ces valeurs s’appliquent telles quelles (partage possible, sans solution).')));
  G.push(el('div', { class: 'row', style: 'margin-top:4px' },
    el('button', { style: 'flex:1', onclick: rerollLevel }, '🎲 Tirer au hasard'),
    el('button', { style: 'flex:1', onclick: levelMenu }, 'Plus…')));
  pagesOf(body, sub, 'niveau', [sec('lvBase', 'Le niveau', '', ...G), ...S]);
}
const allLoose = Lv => Lv.planets.some(p => !p.star) && Lv.planets.every(p => p.star || p.loose);
// événements (comme les niveaux 64, 74, 79) : à un objectif réussi (et quelques secondes plus tard), un astre décroche et fonce
// vers un autre (« libre »), ou une étoile se réveille et grossit (« éveil »)
function panelEvents(Lv) {
  const E = Lv.ev || [], nS = Lv.steps.length, solids = Lv.planets.map((p, i) => i).filter(i => !Lv.planets[i].star), stars = Lv.planets.map((p, i) => i).filter(i => Lv.planets[i].star);
  const when = e => el('select', { style: 'flex:1', onchange: ev => { e.s = +ev.target.value; changed(false); } }, Array.from({ length: nS + 1 }, (_, q) => el('option', { value: q, selected: q === e.s }, q ? `Objectif ${q} réussi` : 'Au décollage')));
  const opts = (cur, list) => list.map(i => el('option', { value: i, selected: i === cur }, bodyLabel(Lv, i)));
  const card = (e, k) => el('div', { class: 'sub', style: 'margin-bottom:6px' },
    el('div', { class: 'row' }, el('b', { style: 'flex:none' }, e.k === 'trou' ? '🕳️ Trou noir' : e.k === 'eveil' ? '☀️ Éveil' : '☄️ Décrochage'), when(e), el('button', { class: 'dan', onclick: () => { E.splice(k, 1); if (!E.length) delete Lv.ev; changed(false); renderPanel(); } }, '×')),
    slider('Délai', 0, 30, 0.5, e.d || 0, v => v ? `${v} s après` : 'aussitôt', v => { e.d = v; changed(false); }),
    e.k === 'trou' ? el('div', {},
      el('div', { class: 'row' }, el('label', {}, 'Étoile 1'), el('select', { onchange: ev => { e.i = +ev.target.value; changed(false); } }, opts(e.i, stars.filter(i => i !== e.j)))),
      el('div', { class: 'row' }, el('label', {}, 'Étoile 2'), el('select', { onchange: ev => { e.j = +ev.target.value; changed(false); } }, opts(e.j, stars.filter(i => i !== e.i)))),
      el('div', { class: 'hint' }, 'Jusque-là, elles restent sagement côte à côte. Ensuite, si elles se touchent (ou leurs zones d’aspiration), elles dansent, fusionnent et s’effondrent en trou noir.'))
    : e.k === 'eveil' ? el('div', {},
      el('div', { class: 'row' }, el('label', {}, 'Étoile'), el('select', { onchange: ev => { e.i = +ev.target.value; changed(false); renderPanel(); } }, opts(e.i, stars))),
      slider('Grossit', 1, 4, 0.05, e.g || 1.6, v => `× ${v.toFixed(2)}`, v => { e.g = +v.toFixed(2); changed(false); }),
      slider('Vitesse', 0.01, 1, 0.01, e.gv || 0.1, v => `${v.toFixed(2)} / s`, v => { e.gv = +v.toFixed(2); changed(false); }),
      ...(P => { const zr = k => v => v > (+P[k] || 0) + 0.05 && v >= 1.05 ? `× ${v.toFixed(1)}` : 'inchangé', zs = (t, k, hi) => slider(t, +P[k] || 0, hi, 0.1, e[k] || +P[k] || 0, zr(k), v => { if (v > (+P[k] || 0) + 0.05 && v >= 1.05) e[k] = +v.toFixed(1); else delete e[k]; if (e.az && e.dz && e.az > e.dz) e.az = e.dz; changed(false); }); // zones : en rayons de l'étoile une fois grossie
        return [slider('Couleur', 0, 1, 0.05, e.temp ?? +((P.temp ?? 0.5) * (1 - 0.9 * Math.min(1, ((e.g || 1.6) - 1) / 0.5))).toFixed(2), v => starName({ temp: v }), v => { e.temp = +v.toFixed(2); changed(false); }), zs('Décompose', 'dz', 8), zs('Aspire', 'az', 8), zs('Décor', 'ez', 12)]; })(Lv.planets[e.i]))
    : el('div', {},
      el('div', { class: 'row' }, el('label', {}, 'Astre'), el('select', { onchange: ev => { e.i = +ev.target.value; changed(false); } }, opts(e.i, solids))),
      el('div', { class: 'row' }, el('label', {}, 'Fonce vers'), el('select', { onchange: ev => { e.to = +ev.target.value; changed(false); } }, opts(e.to, Lv.planets.map((p, i) => i).filter(i => i !== e.i)))),
      slider('Élan', 0, 120, 1, e.v ?? 20, v => `${v} m/s`, v => { e.v = v; changed(false); })));
  const add = k => { if (E.length >= EV_MAX) { edToast(`${EV_MAX} événements au plus`); return; }
    if (k === 'trou') { // deux nouvelles étoiles qui se touchent, au centre de la vue
      if (Lv.planets.length + 2 > ED_MAX.planets) { edToast(`${ED_MAX.planets} astres au plus`); return; }
      const [cx, cy] = freeSpot(Lv, (W / 2 - ox) / scale, ((ED.top + ED.mapBottom) / 2 - oy) / scale, 120), n = Lv.planets.length;
      Lv.planets.push({ type: 'soleil', star: true, x: Math.round(cx - 47), y: Math.round(cy), r: 58, g: 5, temp: 0.9, lum: 1.3, dz: 2.2, az: 1.4, ez: 3.2 },
        { type: 'soleil', star: true, x: Math.round(cx + 47), y: Math.round(cy), r: 50, g: 5, temp: 0.15, lum: 1.1, dz: 2.2, az: 1.4, ez: 3.2 });
      (Lv.ev = E).push({ s: Math.min(1, nS), d: 0, k, i: n, j: n + 1 }); changed(true); renderPanel(); edToast('Deux étoiles ajoutées : elles deviendront un trou noir', 1600); return; }
    const i = k === 'eveil' ? stars[0] : solids.find(j => j !== Lv.start.p) ?? solids[0], to = Lv.planets.findIndex((p, j) => j !== i && p.star) >= 0 ? Lv.planets.findIndex((p, j) => j !== i && p.star) : Lv.planets.findIndex((p, j) => j !== i);
    (Lv.ev = E).push(k === 'eveil' ? { s: Math.min(1, nS), d: 0, k, i, g: 1.6, gv: 0.12 } : { s: Math.min(1, nS), d: 0, k, i, to, v: 25 }); changed(false); renderPanel(); };
  return sec('ev', 'Événements', E.length ? `${E.length}` : 'aucun', ...E.map(card),
    el('div', { class: 'row' }, el('button', { style: 'flex:1', disabled: solids.length < 2, onclick: () => add('libre') }, '＋ ☄️ Décrochage'), el('button', { style: 'flex:1', disabled: !stars.length, onclick: () => add('eveil') }, '＋ ☀️ Éveil')),
    el('div', { class: 'row' }, el('button', { style: 'flex:1', onclick: () => add('trou') }, '＋ 🕳️ Trou noir (deux étoiles qui s’effondrent)')),
    el('div', { class: 'hint' }, 'Décrochage : l’astre quitte son orbite et fonce vers un autre (collisions comprises). Éveil : l’étoile grossit, change de couleur et étend ses zones. Trou noir : deux étoiles collées attendent l’objectif choisi pour fusionner.'));
}
function setMan(k, v, lo, hi) {
  const Lv = EL(), x = +String(v).replace(',', '.'); if (!(x >= lo && x <= hi)) return;
  histRecord(); Lv[k] = Math.round(x * 10) / 10; Lv.manual = true; delete Lv.byFlight; delete Lv.dirty; saveDraft(); refreshTitle(); renderPanel();
}

// --- Vérifier (solveur) ---
function panelSolver(body) {
  const Lv = EL();
  if (ED.solve) {
    body.append(el('div', { class: 'card' }, el('b', {}, 'Recherche de solutions…'), el('div', { class: 'bar' }, el('i', { id: 'edProg', style: `width:${Math.round(ED.solve.progress * 100)}%` })),
      el('button', { onclick: () => { stopSolve(); renderPanel(); } }, 'Arrêter')));
    return;
  }
  const r = ED.lastResult && ED.lastResult.level === Lv ? ED.lastResult : null, no = noSolver(Lv);
  const ready = Lv.hint && !Lv.dirty && !(r && r.error), manual = Lv.manual && Lv.fuel && Lv.time;
  body.append(el('div', { class: 'card' },
    el('b', { class: ready ? 'ok' : r && r.error ? 'ko' : '' }, ready ? '✓ Niveau faisable' : r && r.error ? `✕ Pas de solution trouvée` : manual ? (Lv.byFlight ? '✓ Réglé d’après ton vol' : 'Réglé à la main (sans solution)') : 'À vérifier'),
    el('div', { class: 'hint' }, ready ? `Gaz ${Lv.fuel} · chrono ${Lv.time} s · prêt à partager.` : r && r.error ? `${r.error}. Modifie le niveau, ou pilote-le toi-même : ton vol servira de solution.` : manual ? `Gaz ${Lv.fuel} · chrono ${Lv.time} s · prêt à partager.` : no ? `Le solveur ne sait pas jouer « ${no} ». Pilote toi-même : ton vol réussi fixera le gaz et le chrono.` : 'Le solveur cherche une solution, puis calcule le gaz, le chrono et la trajectoire conseillée (aide « ? »).'),
    ready && r && r.fromRec ? el('div', { class: 'hint' }, 'La solution conseillée est ton vol.') : null,
    ready && r && !r.error ? el('div', { class: 'hint' }, `Gaz minimum ${r.minFuel.toFixed(2)} · meilleur temps (moitié du gaz) ${r.tFastHalf.toFixed(1)} s`) : null));
  if (!no) body.append(el('button', { class: 'pri', onclick: () => startSolve() }, ready ? 'Relancer le solveur' : 'Lancer le solveur'));
  body.append(el('button', { class: no || (r && r.error) ? 'pri' : '', onclick: () => testLevel(true) }, '🕹 Piloter moi-même (gaz illimité)'));
  body.append(el('div', { class: 'hint' }, no ? 'Réussis le niveau une fois : il devient prêt à partager.' : 'Réussis le niveau : ton vol guide le solveur, et sert de solution s’il n’en trouve pas.'));
  if (ready) body.append(toggle('Solution', ED.showHint, 'voir la trajectoire sur la carte', on => { ED.showHint = on; }));
}

const noSolver = Lv => { const s = Lv.steps.find(s => NO_PILOT.has(s.type)); return s ? stepText(Lv, s) : ''; };
function startSolve(seeds) {
  const Lv = EL(); if (noSolver(Lv)) { ED.tab = 'solveur'; renderPanel(); return; }
  const mg = Lv.margins || defaultMargins(ED.cur, ED.levels.length);
  stopSolve();
  const g = calibrate(Lv, mg, 0.6, seeds || null);
  const job = { progress: 0, cancel: false, level: Lv };
  ED.solve = job; ED.tab = 'solveur';
  renderPanel();
  const slice = () => {
    if (job.cancel) return;
    const t0 = performance.now();
    let r;
    while (performance.now() - t0 < 30) { r = g.next(); if (r.done) break; job.progress = r.value; }
    const bar = document.getElementById('edProg');
    if (bar) bar.style.width = Math.round(job.progress * 100) + '%';
    if (r && r.done) {
      ED.solve = null;
      let res = r.value;
      // le solveur n'a rien trouvé, mais le joueur a réussi un vol : il devient la solution
      const rc = ED.rec && ED.rec.level === Lv ? ED.rec : null;
      if (res.error && rc) res = { minFuel: rc.used, fuel: Math.ceil(rc.used * mg.fuel * 10) / 10, tFastHalf: rc.t, time: Math.max(1, Math.ceil(rc.t * mg.time)), hint: rc.P, hintUsed: rc.used, hintT: rc.t, fromRec: true };
      ED.lastResult = { ...res, level: Lv };
      if (!res.error) { Lv.fuel = res.fuel; Lv.time = res.time; Lv.hint = res.hint; delete Lv.dirty; delete Lv.manual; delete Lv.byFlight; ED.hintCache = null; saveDraft(); refreshTitle(); if (ED.hist) ED.hist.last = ser(Lv); }
      if (ED.tab === 'solveur') renderPanel();
      edToast(res.error ? 'Pas de solution trouvée' : '✓ Niveau faisable', 1600);
      return;
    }
    setTimeout(slice, 0);
  };
  setTimeout(slice, 0);
}
function stopSolve() { if (ED.solve) ED.solve.cancel = true; ED.solve = null; }

function testLevel(record) {
  edBlur(); edKeep(); const Lv = EL();
  if (!Lv.steps.length) { ED.tab = 'obj'; if (ED.sheet === 'min') ED.sheet = 'mid'; editorLayout(); renderPanel(); edToast('Ajoute au moins un objectif avant d’essayer', 2200); return; }
  stopSolve(); histCommit(); saveDraft(true); edDrop(); clearTimeout(setView.t); document.querySelector('.pop')?.remove(); document.getElementById('edToast')?.remove();
  for (const id of ['edTop', 'edPanel', 'edCenter']) document.getElementById(id).style.display = 'none';
  testMode = true; screen = 'game';
  resize(); // mise en page du jeu (et non celle de l'éditeur) avant de lancer le niveau
  testRec = { auto: record === true }; // chaque essai est enregistré ; en « gaz illimité », le vol réussi part directement au solveur
  const c = JSON.parse(ser(Lv)); // l'essai se joue sur une copie : rien de ce qui s'y casse ne revient dans le niveau
  if (record === true) { // gaz et chrono illimités ; le vol réussi servira de base au solveur
    c.fuel = 9999; c.time = 9999; delete c.hint;
  }
  loadLevel(ED.cur, c);
}
// vol du joueur réussi : on le rejoue, on en tire des points de passage pour le solveur, et il sert de solution de secours
function recordDone(runs) {
  if (screen !== 'game' || !testMode || state !== 'won') return; // (un autre essai a déjà commencé)
  const fl = testFlight; backToEditor();
  const Lv = EL(), P = { rec: runs }, r = noSolver(Lv) ? { ok: false } : fly(Lv, P, null);
  if (!r.ok) { // objectifs que le solveur ne joue pas, ou vol qui ne se rejoue pas à l'identique : le vol lui-même fixe le gaz et le chrono
    if (!fl) { alertBox('Ce vol ne se rejoue pas à l’identique. Réessaie avec un vol un peu plus franc.'); return; }
    const mg = Lv.margins || defaultMargins(ED.cur, ED.levels.length);
    histRecord(); Lv.fuel = Math.max(1, Math.min(500, Math.ceil(fl.used * mg.fuel * 10) / 10)); Lv.time = Math.max(5, Math.min(2000, Math.ceil(fl.t * mg.time))); Lv.manual = Lv.byFlight = true; delete Lv.dirty; delete Lv.hint; delete Lv.stars;
    ED.lastResult = null; histCommit(); saveDraft(true); ED.tab = 'solveur'; if (ED.sheet === 'min') ED.sheet = 'mid'; editorLayout(); refreshTitle(); renderPanel(); edToast('✓ Gaz et chrono réglés d’après ton vol', 2200); return;
  }
  const seeds = [1, 2, 3].map(k => Lv.steps.map((_, si) => {
    const pts = r.path.filter((_, j) => r.steps[j] === si);
    return Array.from({ length: k }, (_, q) => pts[Math.floor((q + 1) * pts.length / (k + 1))]).filter(Boolean);
  }));
  ED.rec = { level: Lv, P, used: r.used, t: r.t };
  if (ED.sheet === 'min') ED.sheet = 'mid';
  editorLayout(); startSolve(seeds);
}

// ===== Menu du niveau (titre en haut) =====
function levelMenu() {
  const Lv = EL(), r = document.getElementById('edTitle').getBoundingClientRect();
  const others = ED.levels.map((l, i) => i).filter(i => i !== ED.cur);
  popMenu(r.left + r.width / 2, r.bottom - 14, Lv.name || 'Sans nom', [
    ['✏️', 'Renommer', renameLevel],
    ['📤', 'Partager…', () => shareMenu(Lv)],
    ['⧉', 'Dupliquer ce niveau', () => { const c = JSON.parse(ser(Lv)); delete c.stars; c.name = (c.name || 'Sans nom') + ' (copie)'; ED.levels.splice(ED.cur + 1, 0, c); saveDraft(); selectLevel(ED.cur + 1); edToast('Copie créée', 1200); }],
    ['＋', 'Nouveau niveau', chooseTemplate],
    others.length ? '-' : null,
    ...others.slice(0, 12).map(i => ['↪', `Ouvrir « ${ED.levels[i].name || 'Sans nom'} »`, () => selectLevel(i)]),
    '-',
    ['🗑', 'Supprimer ce niveau', () => confirmBox(`Supprimer « ${Lv.name || 'Sans nom'} » ?`, () => {
      ED.levels.splice(ED.cur, 1); saveDraft();
      if (!ED.levels.length) { closeEditor(); return; } // plus aucune création : retour à la liste
      selectLevel(Math.min(ED.cur, ED.levels.length - 1));
    }, 'Supprimer'), 'dan'],
  ]);
}
function renameLevel() {
  const Lv = EL();
  modal((box, close) => {
    const inp = el('input', { type: 'text', value: Lv.name || '', maxLength: 40, placeholder: 'Nom du niveau' });
    const ok = () => { Lv.name = inp.value.trim() || 'Sans nom'; edited(); close(); if (screen === 'editor') renderPanel(); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    box.append(el('h3', {}, 'Renommer'), inp, el('div', { class: 'row' }, el('button', { style: 'flex:1', onclick: close }, 'Annuler'), el('button', { class: 'pri', style: 'flex:1', onclick: ok }, 'OK')));
    setTimeout(() => { inp.focus(); inp.select(); }, 60);
  });
}
// remplace le niveau en cours par un tirage au hasard
function rerollLevel() {
  confirmBox('Remplacer ce niveau par un tirage au hasard ? (↶ pour revenir)', () => {
    histCommit(); ED.hist.u.push(ED.hist.last); ED.hist.r = [];
    ED.levels[ED.cur] = randomLevel(); ED.sel = null; ED.view = null; ED.rec = null;
    fixLevel(ED.levels[ED.cur]); saveDraft(); ED.view = null; selectLevel(ED.cur, true); ED.hist.last = ser(EL()); syncUndo();
  }, 'Remplacer');
}

// ===== Nouveau niveau : vierge, au hasard ou à partir d'un niveau officiel (copie, l'original n'est jamais modifié) =====
// copie d'un niveau officiel (ou niveau vierge, ou tiré au hasard) : tout ce qui fait l'original — physique, gaz et chrono, histoire,
// messages radio, ciel et son changement, aspect et noms des mondes, zones d'étoiles, ceintures, événements, croiseurs
function officialCopy(src, rnd) {
    const c = rnd ? randomLevel() : src ? JSON.parse(JSON.stringify(src, (k, v) => ['_B', 'hint', 'stars', 'margins', 'human'].includes(k) ? undefined : v)) : newLevel(); // (gaz et chrono gardés : la copie se joue comme l'original)
    const lk = src && typeof LOOKS !== 'undefined' && LOOKS[LEVELS.indexOf(src)]; // copie d'un niveau officiel : son ciel, l'aspect et le nom de ses mondes, ses zones d'étoiles et ses ceintures retouchées
    if (lk) { if (lk.sky && SKY[lk.sky]) c.sky = lk.sky;
      for (const [k, q] of Object.entries(lk.p || {})) if (c.planets[k]) Object.assign(c.planets[k], JSON.parse(JSON.stringify(q)));
      for (const [k, q] of Object.entries(lk.z || {})) if (c.planets[k] && c.planets[k].star) Object.assign(c.planets[k], q);
      for (const [k, q] of Object.entries(lk.b || {})) if (c.belts && c.belts[k]) Object.assign(c.belts[k], q); }
    if (src) c.planets.forEach((p, i) => { if (p.orbit && (p.x === undefined || p.y === undefined)) { const [x, y] = bodyPos(c, i, 0); p.x = Math.round(x); p.y = Math.round(y); } }); // (les lunes des niveaux officiels n'ont que leur orbite)
    if (src && LEVELS.indexOf(src) >= 0 && LEVELS.indexOf(src) < 40) c.classic = true; // règles des niveaux 1 à 40 : sans jauge Gamma
    if (lk && lk.sky2) c.sky2 = lk.sky2.slice();
    if (lk && lk.sector) c.sector = lk.sector;
    if (lk && lk.story) { const st = lk.story, R = []; // l'histoire : texte d'ouverture, messages radio, message de victoire
      if (st.i) c.intro = st.i.slice(0, INTRO_LEN);
      for (const [k, who, txt, dl, col] of st.r || []) if (k < c.steps.length) R.push({ w: 'p', n: k + 1, dl: dl || 0, who: who.slice(0, 24), c: col || VOICES[who] || '#ffffff', txt: txt.slice(0, RADIO_LEN) });
      if (st.e) R.push({ w: 'a', n: c.steps.length, dl: 0, who: st.e[0].slice(0, 24), c: VOICES[st.e[0]] || '#ffffff', txt: st.e[1].slice(0, RADIO_LEN) });
      if (R.length) c.radio = R.slice(0, RADIO_MAX); }
    if (!rnd) c.name = src ? `${(lk && lk.title) || src.name} (perso)` : 'Mon niveau';
    return c;
}
function chooseTemplate() {
  const make = (src, rnd) => {
    const c = officialCopy(src, rnd);
    c.dirty = true;
    if (screen === 'editor') { ED.levels.push(c); saveDraft(); selectLevel(ED.levels.length - 1); }
    else { const mine = persoList('mine'); mine.push(c); persoSave('mine', mine); closePerso(); openEditor(mine.length - 1); }
  };
  choiceBox('Nouveau niveau', 'Par où commencer ?', [
    ['✨', 'Vierge', 'Deux planètes et un objectif, à toi de jouer', () => make(null)],
    ['🎲', 'Au hasard', 'Un niveau tiré au sort, à retoucher', () => make(null, true), 'pri'],
    ['📚', 'Depuis un niveau officiel', 'Une copie à modifier librement', () => pickOfficial(make)],
  ]);
}
function pickOfficial(make) {
  modal((box, close) => {
    box.append(el('h3', {}, 'Choisir un modèle'), el('p', { class: 'sub' }, 'Ta copie se modifie librement ; l’original ne change pas.'),
      el('div', { class: 'menu', style: 'max-height:55vh;overflow-y:auto' }, LEVELS.map((l, i) => el('button', { style: 'text-align:left', onclick: () => { close(); make(l); } }, `${i + 1}. ${l.name}`))),
      el('button', { onclick: close }, 'Annuler'));
  });
}
// niveau tiré au hasard (à calibrer ensuite avec le solveur) : nombre, types, tailles, couleurs, gravités, orbites imbriquées,
// étoiles, anneaux, ceintures, objectifs enchaînés et grand voyage, tout est tiré ; seul garde-fou : un départ hors de l'ombre
function randomLevel() {
  for (let attempt = 0; attempt < 40; attempt++) {
    const Lv = randomLevelTry();
    invalidate(Lv); const st = startState(Lv);
    if (!inShadow(snapshot(Lv, 0), st.x, st.y)) return Lv;
  }
  return newLevel();
}
function randomLevelTry() {
  const R = (a, b) => a + Math.random() * (b - a), I = (a, b) => Math.floor(R(a, b + 1)), pickOf = a => a[Math.floor(Math.random() * a.length)], chance = p => Math.random() < p;
  const tall = chance(0.35), Hh = tall ? 2 * WORLD_H : WORLD_H;
  const rocky = ['terre', 'mars', 'lune', 'mercure', 'venus', 'perso'], giant = ['jupiter', 'saturne', 'uranus', 'neptune', 'perso'];
  const planets = [];
  const free = (x, y, r, gap = 120) => x - r > 20 && x + r < WORLD_W - 20 && y - r > 60 && y + r < Hh - 60 && planets.every(q => q.orbit || Math.hypot(q.x - x, q.y - y) > q.r + r + gap);
  const dress = p => { // apparence au hasard
    if (p.type === 'perso') { p.color = '#' + [0, 0, 0].map(() => I(40, 240).toString(16).padStart(2, '0')).join(''); p.style = pickOf(Object.keys(STYLES)); }
    else if (chance(0.3)) { p.tint = '#' + [0, 0, 0].map(() => I(40, 240).toString(16).padStart(2, '0')).join(''); p.shade = +R(0.3, 0.9).toFixed(2); }
    if (chance(0.35)) p.g = +R(0.5, 2.5).toFixed(1);
    if (chance(0.3)) p.axis = I(-60, 60);
    if (chance(0.25)) { if (chance(0.5)) p.ringTilt = I(-90, 90); p.ring = chance(0.7) ? pickOf(RING_COLORS) : '#' + [0, 0, 0].map(() => I(60, 240).toString(16).padStart(2, '0')).join(''); const f = pickOf(Object.keys(RING_FORMS)); if (f !== 'classique') p.ringForm = f; }
    return p;
  };
  // départ : n'importe où, plutôt dans le bas ; arrivée : loin du départ
  const sy = chance(0.75) ? I(Math.round(Hh * 0.7), Hh - 380) : I(300, Hh - 380);
  planets.push(dress({ type: pickOf(rocky), x: I(150, 850), y: sy, r: I(45, 110) }));
  delete planets[0].g;
  for (let t = 0; t < 200; t++) {
    const big = chance(0.4), r = big ? I(80, 150) : I(30, 90), x = I(100, 900), y = I(150, Hh - 150);
    if (Math.abs(y - sy) < Hh * 0.4 || !free(x, y, r)) continue;
    planets.push(dress({ type: pickOf(big ? giant : rocky), x, y, r })); break;
  }
  if (planets.length < 2) planets.push(dress({ type: pickOf(rocky), x: I(200, 800), y: sy > Hh / 2 ? 300 : Hh - 300, r: 70 }));
  // astres de plus, étoiles comprises
  const extra = tall ? I(2, 8) : I(0, 5);
  for (let k = 0, t = 0; k < extra && t < 500; t++) {
    const star = chance(0.15), big = chance(0.35), r = star ? I(40, 110) : big ? I(80, 150) : I(20, 90), x = I(60, 940), y = I(80, Hh - 80);
    if (!free(x, y, r, star ? 200 : 100)) continue;
    planets.push(star ? { type: 'soleil', star: true, x, y, r, temp: +R(0, 1).toFixed(2), lum: +R(0.5, 1.8).toFixed(2) } : dress({ type: pickOf(big ? giant : rocky), x, y, r }));
    k++;
  }
  // orbites : n'importe quel astre (sauf le départ) peut tourner autour d'un autre, parfois en cascade
  const Lv = { name: pickOf(['Dérive', 'Cap', 'Passage', 'Remous', 'Traversée', 'Écho', 'Halo', 'Faille', 'Vertige', 'Sillage', 'Orée', 'Abîme']) + ' ' + pickOf(['lointain', 'étroit', 'oublié', 'sauvage', 'perdu', 'des géants', 'du silence', 'pourpre', 'boréal', 'des ombres']) + (tall ? ' · grand voyage' : ''),
    planets, start: { p: 0, a: +R(-Math.PI, Math.PI).toFixed(4) }, steps: [], dirty: true };
  if (tall) Lv.h = Hh;
  const nm = I(0, 3);
  for (let k = 0; k < nm; k++) {
    const host = I(0, planets.length - 1), hp = planets[host];
    const moon = { type: chance(0.8) ? 'lune' : pickOf(rocky), r: I(12, Math.max(14, Math.round(hp.r * 0.45))), orbit: { p: host, d: 0, a0: +R(0, 6.28).toFixed(2), dir: chance(0.5) ? 1 : -1 } };
    moon.orbit.d = hp.r + moon.r + I(40, 160);
    if (chance(0.2)) { moon.type = 'soleil'; moon.star = true; moon.temp = +R(0, 1).toFixed(2); moon.lum = +R(0.5, 1.8).toFixed(2); } else dress(moon);
    planets.push(moon); placeMoon(Lv, planets.length - 1);
    if (moon.x < -200 || moon.x > WORLD_W + 200) planets.pop();
  }
  // le départ doit rester fixe et le plus bas des deux premiers astres sert de départ si l'arrivée a été tirée dessous
  if (chance(0.15) && !planets[1].orbit) { // parfois la planète d'arrivée tourne autour d'une étoile ou d'un géant
    const host = planets.findIndex((q, i) => i > 1 && !q.orbit && q.r >= 60);
    if (host > 1) { const q = planets[host], p = planets[1]; p.orbit = { p: host, d: Math.round(Math.hypot(p.x - q.x, p.y - q.y)), a0: +Math.atan2(p.y - q.y, p.x - q.x).toFixed(4), dir: chance(0.5) ? 1 : -1 }; }
  }
  // ceintures autour d'astres fixes, si elles n'enferment ni le départ ni l'arrivée
  for (let k = 0, nb = I(0, 2); k < nb; k++) {
    const i = I(2, Math.max(2, planets.length - 1)), q = planets[i];
    if (!q || q.orbit) continue;
    const br = Math.round(q.r * R(1.8, 3) + 30), bw = I(20, 60);
    if ([0, 1].every(j => Math.hypot(planets[j].x - q.x, planets[j].y - q.y) > br + bw + planets[j].r + 60 + (planets[j].orbit ? planets[j].orbit.d : 0))) (Lv.belts = Lv.belts || []).push({ p: i, r: br, w: bw });
  }
  // objectifs : 1 à 4, enchaînés au hasard ; le dernier est souvent un atterrissage
  const nsteps = I(1, 4), solid = planets.map((q, i) => i).filter(i => !planets[i].star);
  for (let k = 0; k < nsteps; k++) {
    const last = k === nsteps - 1, u = Math.random();
    if (last && u < 0.75) Lv.steps.push({ type: 'land', p: chance(0.15) ? 0 : 1 });
    else if (u < 0.4) { const p = planets[I(1, planets.length - 1)]; Lv.steps.push({ type: 'zone', x: I(120, 880), y: Math.round(Math.max(150, Math.min(Hh - 150, p.y + R(-300, 300)))), r: I(60, 110) }); }
    else if (u < 0.75) Lv.steps.push({ type: 'orbit', p: pickOf(planets.map((q, i) => i).filter(i => i !== 0)), n: chance(0.8) ? 1 : 2 });
    else Lv.steps.push({ type: 'land', p: pickOf(solid.filter(i => i !== 0)) ?? 1 });
  }
  return Lv;
}

function newLevel() {
  return { name: 'Nouveau niveau', planets: [{ type: 'terre', x: 500, y: 1500, r: 100 }, { type: 'mars', x: 500, y: 600, r: 80 }], start: { p: 0, a: -1.5708 }, steps: [{ type: 'land', p: 1 }], dirty: true };
}

// ===== Écran « Créer / partager » =====
function closePerso() { document.getElementById('persoScr')?.remove(); }
// écran plein : glisser vers la droite (ou vers le bas, depuis le haut du contenu) le fait partir dans ce sens, puis onBack ;
// pas assez glissé, il revient en place
function swipeBack(scr, onBack) {
  let sx = null, sy = 0, dir = '', d = 0;
  scr.addEventListener('touchstart', e => {
    sx = null; if (e.touches.length !== 1 || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; dir = ''; d = 0;
  }, { passive: true });
  scr.addEventListener('touchmove', e => {
    if (sx === null) return;
    const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (!dir) {
      if (dx > 10 && dx > Math.abs(dy) * 1.2) dir = 'x';
      else if (dy > 10 && dy > Math.abs(dx) * 1.2 && scr.scrollTop <= 0) dir = 'y';
      else if (Math.abs(dx) > 10 || Math.abs(dy) > 10) { sx = null; return; } // défilement normal
      if (dir) { sx = t.clientX; sy = t.clientY; scr.style.transition = 'none'; }
      return;
    }
    e.preventDefault();
    d = Math.max(0, dir === 'x' ? t.clientX - sx : t.clientY - sy);
    scr.style.transform = dir === 'x' ? `translateX(${d}px)` : `translateY(${d}px)`;
  }, { passive: false });
  const end = () => {
    if (sx === null || !dir) { sx = null; return; }
    sx = null;
    if (d > 90) { scr.style.transition = 'transform .22s ease-in'; scr.style.transform = dir === 'x' ? `translateX(${innerWidth}px)` : `translateY(${innerHeight}px)`; setTimeout(onBack, 220); }
    else { scr.style.transition = 'transform .2s ease-out'; scr.style.transform = ''; }
    dir = '';
  };
  scr.addEventListener('touchend', end); scr.addEventListener('touchcancel', end);
}

// aperçu d'un niveau : astres, ceintures, zones et départ, en petit
function levelThumb(l) {
  const c = el('canvas'), k = Math.min(2, devicePixelRatio || 1), cw = 64, ch = 96;
  c.width = cw * k; c.height = ch * k;
  const g = c.getContext('2d'); g.scale(k, k);
  const hh = worldH(l), s = Math.min(cw / WORLD_W, ch / hh), x0 = (cw - WORLD_W * s) / 2, y0 = (ch - hh * s) / 2;
  const P = l.planets || [], X = p => x0 + p.x * s, Y = p => y0 + p.y * s;
  g.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 18; i++) g.fillRect((i * 37) % cw, (i * 53) % ch, 0.7, 0.7);
  for (const b of l.belts || []) { const p = P[b.p]; if (!p) continue; g.strokeStyle = 'rgba(190,170,140,.6)'; g.lineWidth = Math.max(1, b.w * s); g.setLineDash([1.5, 1.5]); g.beginPath(); g.ellipse(X(p), Y(p), b.r * s, b.r * s * (b.e || 1), (b.tilt || 0) * Math.PI / 180, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
  for (const st of l.steps || []) if (st.type === 'zone') { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 0.8; g.setLineDash([2, 2]); g.beginPath(); g.arc(X(st), Y(st), Math.max(2, st.r * s), 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
  for (const p of P) {
    const r = Math.max(2, p.r * s * 1.15), col = bodyCol(p);
    if (p.star) { const gr = g.createRadialGradient(X(p), Y(p), 0, X(p), Y(p), r * 2.6); gr.addColorStop(0, col); gr.addColorStop(0.4, col + '88'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.beginPath(); g.arc(X(p), Y(p), r * 2.6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = col; g.beginPath(); g.arc(X(p), Y(p), r, 0, Math.PI * 2); g.fill();
    if (hasRings(p)) { g.strokeStyle = ringColor(p); g.lineWidth = 0.8; g.beginPath(); g.ellipse(X(p), Y(p), r * 1.9, r * 0.6, -0.3, 0, Math.PI * 2); g.stroke(); }
  }
  const sp = P[l.start && l.start.p]; if (sp) { const a = l.start.a || 0, r = Math.max(1.6, sp.r * s) + 2; g.fillStyle = '#fff'; g.beginPath(); g.arc(X(sp) + Math.cos(a) * r, Y(sp) + Math.sin(a) * r, 1.6, 0, Math.PI * 2); g.fill(); }
  return c;
}
const isReady = l => !!((l.manual && l.fuel && l.time) || (!l.dirty && l.hint));
const starsTxt = l => { const st = l.stars || [false, false, false]; return st.map(v => v ? '★' : '☆').join(''); };

function openPerso() {
  closePerso();
  cancelJobs(); testMode = false; playCtx = null;
  screen = 'perso';
  const mine = persoList('mine'), recus = persoList('recus');
  const play = (kind, i) => () => {
    closePerso();
    playCtx = { kind, i }; testMode = false; screen = 'game';
    resize(); loadLevel(0, persoList(kind)[i]);
  };
  const edit = i => () => { closePerso(); openEditor(i); };
  const lvCard = (l, onTap, sub, btns) => el('div', { class: 'lv' },
    el('div', { style: 'display:contents', onclick: onTap }, levelThumb(l), el('div', { class: 'tx' }, el('b', {}, l.name || 'Sans nom'), sub)),
    el('div', { class: 'bt' }, btns));
  const mineMenu = (l, i) => choiceBox(l.name || 'Sans nom', null, [
    ['✏️', 'Modifier', null, edit(i)],
    ['📤', 'Partager', 'Le niveau, puis sa solution si tu veux', () => shareMenu(l)],
    ['⧉', 'Dupliquer', null, () => { const m = persoList('mine'), c = JSON.parse(ser(m[i])); delete c.stars; c.name = (c.name || 'Sans nom') + ' (copie)'; m.splice(i + 1, 0, c); persoSave('mine', m); openPerso(); }],
    ['🔤', 'Renommer', null, () => renamePerso('mine', i)],
    ['🗑', 'Supprimer', null, () => confirmBox(`Supprimer « ${l.name || 'Sans nom'} » ?`, () => { const m = persoList('mine'); m.splice(i, 1); persoSave('mine', m); openPerso(); }, 'Supprimer'), 'dan'],
  ], 'Fermer');
  const recuMenu = (l, i) => choiceBox(l.name || 'Sans nom', l.hint ? 'Solution reçue : l’aide « ? » montre la trajectoire.' : 'Sans solution pour l’instant.', [
    ['▶', 'Jouer', null, play('recus', i), 'pri'],
    ['✏️', 'Copier dans mes créations', 'Pour le modifier à ta façon', () => { const m = persoList('mine'), c = JSON.parse(ser(l)); delete c.stars; delete c.hint; c.dirty = true; c.name = (c.name || 'Niveau') + ' (perso)'; m.push(c); persoSave('mine', m); closePerso(); openEditor(m.length - 1); }],
    ['🗑', 'Supprimer', null, () => confirmBox(`Supprimer « ${l.name || 'Sans nom'} » ?`, () => { const r = persoList('recus'); r.splice(i, 1); persoSave('recus', r); openPerso(); }, 'Supprimer'), 'dan'],
  ], 'Fermer');
  const scr = el('div', { id: 'persoScr', class: 'ed', style: 'top:0;bottom:0;overflow-y:auto;padding:calc(env(safe-area-inset-top) + 10px) 14px calc(env(safe-area-inset-bottom) + 24px);background:rgba(0,0,0,.86);display:flex;flex-direction:column;gap:10px' },
    el('div', { class: 'row' }, el('button', { style: 'width:44px;padding:0;font-size:20px', onclick: () => { closePerso(); screen = 'home'; } }, '‹'), el('h3', { style: 'margin:0;flex:1;text-align:center;font-size:20px' }, 'Créer / partager'), el('span', { style: 'width:44px' })),
    el('div', { class: 'row' },
      el('button', { class: 'pri', style: 'flex:1;min-height:52px', onclick: () => chooseTemplate() }, '＋ Créer un niveau'),
      el('button', { style: 'flex:1;min-height:52px', onclick: pasteCode }, '👽 Décoder')),
    el('h4', {}, `Mes créations${mine.length ? ` · ${mine.length}` : ''}`),
    mine.length ? mine.map((l, i) => lvCard(l, edit(i),
      el('small', { style: isReady(l) ? 'color:#ffd60a;letter-spacing:2px' : '' }, isReady(l) ? starsTxt(l) : 'à vérifier avant de partager'),
      [el('button', { class: 'pri', onclick: play('mine', i) }, '▶ Jouer'), el('button', { onclick: () => mineMenu(l, i) }, '⋯')]))
      : el('div', { class: 'hint', style: 'padding:4px 2px' }, 'Aucune création pour l’instant : touche « Créer un niveau ».'),
    el('h4', {}, `Reçus d’amis${recus.length ? ` · ${recus.length}` : ''}`),
    recus.length ? recus.map((l, i) => lvCard(l, play('recus', i),
      el('small', {}, el('span', { style: 'color:#ffd60a;letter-spacing:2px' }, starsTxt(l)), l.hint ? ' · solution reçue' : ''),
      [el('button', { class: 'pri', onclick: play('recus', i) }, '▶ Jouer'), el('button', { onclick: () => recuMenu(l, i) }, '⋯')]))
      : el('div', { class: 'hint', style: 'padding:4px 2px' }, 'Quand un ami t’envoie un niveau, colle son message avec « Décoder un message ».'));
  document.body.append(scr);
  swipeBack(scr, () => { if (document.getElementById('persoScr') === scr) { closePerso(); screen = 'home'; } }); // retour à l'accueil d'un glissé
}
function renamePerso(kind, i) {
  const list = persoList(kind), l = list[i];
  modal((box, close) => {
    const inp = el('input', { type: 'text', value: l.name || '', maxLength: 40, placeholder: 'Nom du niveau' });
    const ok = () => { l.name = inp.value.trim() || 'Sans nom'; persoSave(kind, list); close(); openPerso(); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    box.append(el('h3', {}, 'Renommer'), inp, el('div', { class: 'row' }, el('button', { style: 'flex:1', onclick: close }, 'Annuler'), el('button', { class: 'pri', style: 'flex:1', onclick: ok }, 'OK')));
    setTimeout(() => { inp.focus(); inp.select(); }, 60);
  });
}

// ===== Partage par message extraterrestre (copier-coller dans un message) =====
const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
// ce qui part avec le niveau : tout sauf la solution
const sharePayload = l => JSON.parse(JSON.stringify({ name: l.name || 'Niveau perso', h: l.h, sky: l.sky, planets: l.planets, start: l.start, steps: l.steps, belts: l.belts, cru: l.cru, radio: l.radio, classic: l.classic, intro: l.intro, sector: l.sector, sky2: l.sky2, ev: l.ev, bk: l.bk, fuel: l.fuel, time: l.time }, (k, v) => k[0] === '_' ? undefined : v));

function shareMenu(l) {
  if (!isReady(l)) {
    choiceBox('Pas encore prêt', 'Avant de partager, vérifie que le niveau est faisable : le solveur calcule le gaz et le chrono (onglet « Vérifier » de l’éditeur). Tu peux aussi les régler à la main (onglet « Niveau »).', [
      screen === 'editor' ? ['✓', 'Vérifier maintenant', null, () => { ED.tab = 'solveur'; if (ED.sheet === 'min') ED.sheet = 'mid'; editorLayout(); startSolve(); }, 'pri'] : null,
    ], 'OK');
    return;
  }
  choiceBox(`Partager « ${l.name || 'Niveau perso'} »`, 'Tes amis le collent dans Créer / partager → Décoder un message.', [
    ['🪐', 'Le niveau', 'Sans la solution : à eux de trouver !', () => shareLevel(l), 'pri'],
    ['🧭', 'Sa solution', l.hint && !l.dirty ? 'À envoyer après, s’ils sont bloqués' : 'Pas de solution calculée', () => shareSolution(l)],
  ]);
}
function shareBox(title, text, note) {
  modal((box, close) => {
    const msg = el('p', { class: 'sub' }, note);
    const ta = el('textarea', { value: text, readOnly: true, style: 'min-height:96px;font-size:13px;color:rgba(255,255,255,.75)' });
    box.append(...[el('h3', {}, title), msg,
      navigator.share ? el('button', { class: 'pri', onclick: () => navigator.share({ text }).catch(() => {}) }, '📤 Envoyer à un ami') : null].filter(Boolean),
      el('button', { class: navigator.share ? '' : 'pri', onclick: () => { navigator.clipboard?.writeText(text).then(() => { msg.textContent = '✓ Copié : colle-le dans un message.'; msg.className = 'sub ok'; }, () => { ta.select(); msg.textContent = 'Sélectionne le texte ci-dessous et copie-le.'; }); } }, '📋 Copier le message'),
      ta, el('button', { onclick: close }, 'Fermer'));
  });
}
// partage : le même « message extraterrestre » signé que la sauvegarde (t : N = niveau, S = solution)
function shareLevel(l) {
  if (!isReady(l)) { shareMenu(l); return; }
  const code = alienPack({ t: 'N', l: sharePayload(l) }, '🪐', '🛸');
  shareBox('Partager le niveau 👽', `Défi Orbite : « ${l.name || 'Niveau perso'} »\nCopie tout ce message, puis dans Orbite : Créer / partager → Décoder un message.\n${code}`,
    'Il part sans sa solution. Tu pourras l’envoyer plus tard.');
}
function shareSolution(l) {
  if (l.dirty || !l.hint) { alertBox('Pas encore de solution : lance d’abord le solveur (onglet « Vérifier » de l’éditeur).'); return; }
  let sig; try { sig = levelSig(sanitizeLevel(sharePayload(l))); } catch (err) { sig = levelSig(sharePayload(l)); } // même empreinte que le niveau une fois reçu
  const code = alienPack({ t: 'S', sig, hint: l.hint }, '🧭', '🛸');
  shareBox('Partager la solution 👽', `Solution Orbite pour « ${l.name || 'Niveau perso'} »\nCopie tout ce message, puis dans Orbite : Créer / partager → Décoder un message.\n${code}`,
    'Ton ami verra la trajectoire conseillée avec l’aide « ? ».');
}
// vérifie et nettoie un niveau reçu (on n'accepte que des champs connus, aux bonnes valeurs)
const SKIN_OK = ['dune', 'rouille', 'cite', 'cendre', 'jungle', 'cristal', 'geante', 'roc', 'glace', 'ocean'], MK_OK = ['balafre', 'braises', 'calottes', 'cicatrice', 'cratere', 'cyclone', 'givre', 'lumieres', 'mer', 'nuages', 'tache', 'taches'];
function sanitizeLevel(o) {
  const num = (v, lo, hi) => { if (typeof v !== 'number' || !isFinite(v)) throw 0; return Math.max(lo, Math.min(hi, v)); };
  const int = (v, n) => { if (!Number.isInteger(v) || v < 0 || v >= n) throw 0; return v; };
  const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : undefined;
  if (!o || !Array.isArray(o.planets) || !o.planets.length || o.planets.length > 30 || !Array.isArray(o.steps) || !o.steps.length || o.steps.length > 10) throw 0;
  const n = o.planets.length;
  const planets = o.planets.map(p => {
    if (!BODY_TYPES.includes(p.type)) throw 0;
    const q = { type: p.type, x: num(p.orbit && p.x === undefined ? 0 : p.x, -5000, 6000), y: num(p.orbit && p.y === undefined ? 0 : p.y, -5000, 13000), r: num(p.r, 5, 600) }; // (astre en orbite : sa place vient de l'orbite)
    if (p.g !== undefined) q.g = num(p.g, 0.1, 15);
    if (p.type === 'soleil' || p.star) { q.star = true; if (p.temp !== undefined) q.temp = num(p.temp, 0, 1); if (p.lum !== undefined) q.lum = num(p.lum, 0.2, 3); }
    if (p.orbit) q.orbit = { p: int(p.orbit.p, n), d: num(p.orbit.d, 10, 5000), a0: num(p.orbit.a0, -100, 100), dir: p.orbit.dir === -1 ? -1 : 1 };
    if (p.ring === false) q.ring = false; else if (p.ring === true) q.ring = true; else if (hex(p.ring)) q.ring = hex(p.ring);
    if (RING_FORMS[p.ringForm]) q.ringForm = p.ringForm;
    if (p.ringTilt !== undefined) q.ringTilt = num(p.ringTilt, -180, 180);
    if (p.axis !== undefined) q.axis = num(p.axis, -180, 180);
    if (hex(p.tint)) { q.tint = hex(p.tint); if (p.shade !== undefined) q.shade = num(p.shade, 0, 1); }
    if (hex(p.color)) q.color = hex(p.color);
    if (STYLES[p.style]) q.style = p.style;
    if (str(p.name, 30)) q.name = str(p.name, 30);
    if (p.loose === true && !q.star) q.loose = true;
    if ((p.core === 'roc' || p.core === 'magma') && !q.star) q.core = p.core;
    if (+p.coreR && !q.star) q.coreR = num(p.coreR, 0.05, 0.8);
    if (+p.crust && !q.star) q.crust = num(p.crust, 0.03, 0.6);
    if (+p.roll && !q.star) q.roll = num(p.roll, -1, 1);
    if (q.star && +p.dz) q.dz = num(p.dz, 1, 8); if (q.star && +p.az) q.az = num(p.az, 1, q.dz || 8); if (q.star && +p.ez) q.ez = num(p.ez, 1, 12); // zones de l'étoile
    if (p.spin !== undefined && (q.star || +p.spin)) q.spin = num(p.spin, -1, 1); // étoile : 0 = immobile (sinon elle tourne par défaut)
    if (p.flow !== undefined && !q.star) q.flow = num(p.flow, 0.3, 3);
    if (!q.star && SKIN_OK.includes(p.skin) && Array.isArray(p.pal) && p.pal.length === 4 && p.pal.every(hex)) { q.skin = p.skin; q.pal = p.pal.slice(); } // aspect (copie d'un niveau officiel)
    if (Array.isArray(p.mk)) { const mk = p.mk.slice(0, 6).filter(m => Array.isArray(m) && MK_OK.includes(m[0])).map(m => hex(m[1]) ? (+m[2] ? [m[0], m[1], num(m[2], 0.1, 3)] : [m[0], m[1]]) : [m[0]]); if (mk.length) q.mk = mk; }
    if (hex(p.atmo) && !q.star) q.atmo = hex(p.atmo);
    if (p.ringFlat !== undefined) q.ringFlat = num(p.ringFlat, 0.05, 1);
    if (p.deco === true) q.deco = true; // (astre ajouté au décor d'un niveau officiel : hors de son empreinte)
    return q;
  });
  planets.forEach((p, i) => { for (let k = i, n = 0; planets[k].orbit; n++) { k = planets[k].orbit.p; if (k === i || n > 8) throw 0; } }); // orbites imbriquées permises, sans boucle
  const steps = o.steps.map(s => {
    if (s.type === 'zone') return { type: 'zone', x: num(s.x, -5000, 6000), y: num(s.y, -5000, 13000), r: num(s.r, 10, 500) };
    if (s.type === 'land') return { type: 'land', p: int(s.p, n) };
    if (s.type === 'orbit') return { type: 'orbit', p: int(s.p, n), n: Math.round(num(s.n, 1, 5)) };
    if (s.type === 'hit' || s.type === 'feed' || s.type === 'kill') return { type: s.type, p: int(s.p, n) };
    if (s.type === 'graze') { if (s.c !== undefined) { const nc = Array.isArray(o.cru) ? Math.min(CRU_MAX, o.cru.length) : 0; if (!nc) throw 0; return { type: 'graze', c: int(s.c, nc), d: num(s.d, 5, 300) }; } return { type: 'graze', p: int(s.p, n), d: num(s.d, 5, 300) }; }
    if (s.type === 'hold') return { type: 'hold', t: num(s.t, 1, 300) };
    if (s.type === 'speed') return { type: 'speed', v: num(s.v, 10, 1000) };
    if (s.type === 'cru') { const nc = Array.isArray(o.cru) ? Math.min(CRU_MAX, o.cru.length) : 0; if (!nc) throw 0; return s.c !== undefined ? { type: 'cru', c: int(s.c, nc) } : { type: 'cru', n: Math.round(num(s.n, 1, nc)) }; }
    throw 0;
  });
  const sp = int(o.start && o.start.p, n);
  if (planets[sp].star || planets[sp].orbit) throw 0;
  const lv = { name: str(o.name, 40) || 'Niveau reçu', planets, start: { p: sp, a: num(o.start.a, -10, 10) }, steps, fuel: num(o.fuel, 0.1, 500), time: num(o.time, 1, 2000) };
  if (MAP_H.includes(o.h) && o.h > WORLD_H) lv.h = o.h;
  if (o.sky === 'hasard' || (typeof SKY !== 'undefined' && SKY[o.sky])) lv.sky = o.sky;
  if (Array.isArray(o.belts) && o.belts.length) lv.belts = o.belts.slice(0, 10).map(b => { const q = { p: int(b.p, n), r: num(b.r, 10, 3000), w: num(b.w, 2, 400) }; if (b.e !== undefined && +b.e < 1) q.e = num(b.e, 0.15, 1); if (b.tilt) q.tilt = num(b.tilt, -90, 90); if (+b.vc) q.vc = num(b.vc, 0, 1); if (b.rs !== undefined && +b.rs !== 1) q.rs = num(b.rs, 0.5, 2.5); if (b.dn !== undefined && +b.dn !== 1) q.dn = num(b.dn, 0.3, 2.5); if (hex(b.bc)) q.bc = hex(b.bc); if (b.deco === true) q.deco = true; return q; });
  if (Array.isArray(o.cru) && o.cru.length) lv.cru = o.cru.slice(0, CRU_MAX).map(c => ({ x: num(c.x, -5000, 6000), y: num(c.y, -5000, 13000), a: num(typeof c.a === 'number' ? ((c.a + 180) % 360 + 360) % 360 - 180 : c.a, -180, 180), len: num(c.len, 120, 470), m: int(c.m, CRU_MODELS.length), pal: int(c.pal, CRU_PAL.length), ...(c.sk === undefined ? {} : { sk: int(c.sk, CRU_SKIN.length) }), ...(c.sd === undefined ? {} : { sd: int(c.sd, CRU_MAX) }), ...(typeof c.nom === 'string' && c.nom.trim() ? { nom: c.nom.trim().slice(0, 30) } : {}), sp: num(c.sp, 0, 150), t0: num(c.t0, 0, 60), out: num(c.out, 0, 60), back: num(c.back, 0, 60), las: c.las === true, lc: int(c.lc, CRU_LASER.length), lt: num(c.lt, 0, 30), li: num(c.li, 1, 30), ...(c.ts ? { ts: int(c.ts, 12) } : {}), ...(c.te ? { te: int(c.te, 12) } : {}), ...(c.w ? { w: num(c.w, -0.5, 0.5) } : {}), ...(c.warn === true ? { warn: true } : {}), ...(typeof c.aim === 'boolean' ? { aim: c.aim } : {}), ...(c.mort === true ? { mort: true } : {}), ...(c.ng === true ? { ng: true } : {}), ...(typeof c.nom === 'string' && c.nom ? { nom: c.nom.slice(0, 24) } : {}) })); // (mise en scène des niveaux 61 à 80)
  if (Array.isArray(o.radio) && o.radio.length) lv.radio = o.radio.slice(0, RADIO_MAX).filter(m => m && typeof m.txt === 'string' && m.txt.trim()).map(m => ({ w: m.w === 'a' ? 'a' : 'p', n: Math.round(num(m.n, 1, 10)), dl: num(m.dl || 0, 0, 60), who: str(m.who, 24) || 'RADIO', c: hex(m.c) || '#9ad8ff', txt: str(m.txt, RADIO_LEN) }));
  if (lv.radio && !lv.radio.length) delete lv.radio;
  if (str(o.intro, INTRO_LEN) && o.intro.trim()) lv.intro = str(o.intro, INTRO_LEN);
  if (str(o.sector, 30) && o.sector.trim()) lv.sector = str(o.sector, 30);
  if (Array.isArray(o.sky2) && SKY[o.sky2[1]]) lv.sky2 = [Math.round(num(o.sky2[0], 0, 10)), o.sky2[1], num(o.sky2[2] ?? 0, 0, 30)];
  if (o.bk !== undefined && +o.bk !== 1) lv.bk = num(o.bk, 0.2, 6);
  if (o.classic === true) lv.classic = true;
  if (Array.isArray(o.ev) && o.ev.length) { lv.ev = o.ev.slice(0, EV_MAX).map(e => { const q = { s: Math.round(num(e.s, 0, 10)), d: num(e.d || 0, 0, 120), k: ['eveil', 'trou'].includes(e.k) ? e.k : 'libre', i: int(e.i, n) };
    if (q.k === 'trou') { q.j = int(e.j, n); if (!planets[q.i].star || !planets[q.j].star || q.i === q.j) throw 0; } else if (q.k === 'libre') { if (planets[q.i].star) throw 0; q.to = int(e.to, n); q.v = num(e.v, 0, 200); } else { if (!planets[q.i].star) throw 0; q.g = num(e.g, 1, 4); q.gv = num(e.gv, 0.01, 1); if (e.temp !== undefined) q.temp = num(e.temp, 0, 1); if (+e.dz) q.dz = num(e.dz, 1, 8); if (+e.az) q.az = num(e.az, 1, q.dz || 8); if (+e.ez) q.ez = num(e.ez, 1, 12); } return q; }); }
  return lv;
}

function importCode(text) {
  let kind, data;
  const m = /ORBITE-([NS])1:([A-Za-z0-9_-]+)/.exec(text || ''); // anciens codes, toujours acceptés
  if (m) { kind = m[1]; try { data = JSON.parse(b64d(m[2])); } catch (e) { return 'Code abîmé : vérifie que tout le message a été copié.'; } }
  else {
    const o = alienUnpack(text);
    if (!o && codeKind(text) === 'defi') return CODE_WHERE.defi;
    if (!o) return [...(text || '')].some(g => b64Of[g] !== undefined) ? '📡 Signal brouillé… le message est incomplet ou a été retouché.' : 'Aucun message Orbite trouvé dans ce texte.';
    if (o.v === 1 && typeof o.m === 'string') return CODE_WHERE.save;
    if (o.t === 'N') { kind = 'N'; data = o.l; } else if (o.t === 'S') { kind = 'S'; data = o; } else return 'Message inconnu.';
  }
  const recus = persoList('recus');
  if (kind === 'N') {
    let lv;
    try { lv = sanitizeLevel(data); } catch (e) { return 'Ce niveau n’est pas valide.'; }
    const sig = levelSig(lv);
    const j = recus.findIndex(r => levelSig(sharePayload(r)) === sig);
    if (j >= 0) { // même parcours : déjà reçu ; s'il a changé autrement (nom, messages radio, croiseurs…), on prend la nouvelle version (sa solution reste)
      if (JSON.stringify(sharePayload(recus[j])) === JSON.stringify(sharePayload(lv))) return `« ${lv.name} » est déjà dans tes niveaux reçus.`;
      const keep = { ...recus[j] }; for (const k of Object.keys(sharePayload(recus[j]))) delete keep[k]; for (const k of ['name', 'h', 'sky', 'belts', 'cru', 'radio']) delete keep[k]; recus[j] = Object.assign(keep, lv); persoSave('recus', recus); // (étoiles, solution… gardées)
      return `« ${lv.name} » mis à jour dans tes niveaux reçus.`;
    }
    recus.push(lv); persoSave('recus', recus);
    return `Niveau « ${lv.name} » ajouté. Bonne chance !`;
  }
  const k = recus.findIndex(r => levelSig(sharePayload(r)) === data.sig);
  if (k < 0) return 'Cette solution ne correspond à aucun de tes niveaux reçus : colle d’abord le niveau.';
  if (!data.hint || typeof data.hint !== 'object') return 'Solution abîmée.';
  if (data.hint.rec && !(Array.isArray(data.hint.rec) && data.hint.rec.length < 30000 && data.hint.rec.every(r => Array.isArray(r) && (r.length === 2 || r.length === 6) && r.every(v => typeof v === 'number' && isFinite(v))))) return 'Solution abîmée.';
  recus[k].hint = data.hint; persoSave('recus', recus);
  return `Solution reçue pour « ${recus[k].name} » : l’aide « ? » montre maintenant la trajectoire conseillée.`;
}

function pasteCode() {
  modal((box, close) => {
    const ta = el('textarea', { placeholder: 'Colle ici le message reçu (niveau ou solution)…', style: 'min-height:120px' });
    const msg = el('p', { class: 'sub' }, 'Un ami t’a envoyé un niveau ou une solution ? Colle tout son message.');
    const go = () => { const r = importCode(ta.value), good = /ajouté|Solution reçue/.test(r); msg.textContent = r; msg.className = 'sub ' + (good ? 'ok' : 'ko'); if (good) setTimeout(() => { close(); openPerso(); }, 1000); };
    box.append(el('h3', {}, 'Décoder un message 👽'), msg, ta,
      el('div', { class: 'row' },
        navigator.clipboard?.readText ? el('button', { style: 'flex:1', onclick: () => navigator.clipboard.readText().then(t => { ta.value = t; go(); }, () => { msg.textContent = 'Colle le texte à la main dans la case.'; }) }, '📋 Coller') : null,
        el('button', { class: 'pri', style: 'flex:1', onclick: go }, 'Décoder')),
      el('button', { onclick: close }, 'Fermer'));
  });
}

function alertBox(text) { modal((box, close) => box.append(el('div', { style: 'line-height:1.45' }, text), el('button', { class: 'pri', onclick: close }, 'OK'))); }
function confirmBox(text, yes, label = 'Confirmer') {
  modal((box, close) => box.append(el('div', { style: 'line-height:1.45' }, text), el('div', { class: 'row' },
    el('button', { style: 'flex:1', onclick: close }, 'Annuler'), el('button', { class: /Supprimer/.test(label) ? 'dan' : 'pri', style: 'flex:1', onclick: () => { close(); yes(); } }, label))));
}

// ===== Carte : toucher, glisser, poignées, appui long, double appui, déplacement et zoom =====
const toWorld = e => [(e.clientX - ox) / scale, (e.clientY - oy) / scale];
const LIMIT = 3000; // on peut placer les astres loin hors de l'écran de jeu
const HANDLE = 13;  // rayon des poignées, en points d'écran
// poignées de l'élément choisi : [nom, x, y] (monde)
function handlesOf(Lv, Bs) {
  const s = ED.sel; if (!s) return [];
  if (s.kind === 'body' && Bs[s.i]) { const b = Bs[s.i], a = -Math.PI / 4; return [['r', b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r]]; }
  if (s.kind === 'zone' && Lv.steps[s.i]) { const z = Lv.steps[s.i], a = -Math.PI / 4; return [['zr', z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * z.r]]; }
  if (s.kind === 'belt' && Bs.belts && Bs.belts[s.i]) { const b = Bs.belts[s.i]; return [['br', ...beltPt(b, 0, b.r)], ['bw', ...beltPt(b, -Math.PI / 2, b.r + b.w / 2)]]; }
  if (s.kind === 'cru' && Lv.cru && Lv.cru[s.i]) { const c = Lv.cru[s.i], a = c.a * Math.PI / 180, d = c.len / 2 + 30 / scale; return [['ca', c.x + Math.cos(a) * d, c.y + Math.sin(a) * d]]; }
  return [];
}

function editorPointerDown(e) {
  if (e.clientY < ED.top || e.clientY > ED.mapBottom) return;
  document.getElementById('edToast')?.remove(); edBlur(); cancelAnimationFrame(edGlide.t);
  if (e.isPrimary) { ED.ptrs.clear(); ED.pinch = null; } // premier doigt : aucun autre n'est posé (un doigt « fantôme » resté en mémoire ferait zoomer au lieu de glisser)
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  ED.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ED.ptrs.size === 2) { // deux doigts : zoom
    const [a, b] = [...ED.ptrs.values()];
    ED.pinch = { d: hyp(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, scale, ox, oy };
    ED.drag = null; clearTimeout(ED.lp);
    return;
  }
  const Lv = EL(), [wx, wy] = toWorld(e), tol = 22 / scale; // zones de toucher larges, faites pour le doigt
  const Bs = snapshot(Lv, 0), st = startState(Lv);
  let hit = null;
  for (const [k, hx, hy] of handlesOf(Lv, Bs)) if (hyp(wx - hx, wy - hy) < 26 / scale) { hit = { kind: 'handle', h: k }; break; }
  if (!hit && hyp(wx - st.x, wy - st.y) < 30 / scale) hit = { kind: 'start' };
  if (!hit) { let best = tol; for (let i = Lv.planets.length - 1; i >= 0; i--) { const b = Bs[i]; if (!b) continue; const q = hyp(wx - b.x, wy - b.y) - b.r; if (q < best) { best = Math.max(0, q); hit = { kind: 'body', i }; } } } // le plus proche du doigt
  if (!hit) { const k = cruAt(Lv, wx, wy, 10 / scale); if (k >= 0) hit = { kind: 'cru', i: k }; }
  if (!hit) Lv.steps.forEach((s, i) => { if (!hit && s.type === 'zone' && hyp(wx - s.x, wy - s.y) < s.r + tol) hit = { kind: 'zone', i }; });
  if (!hit && Bs.belts) Bs.belts.forEach((b, k) => { if (!hit && beltDist(b, wx, wy) < b.w / 2 + tol) hit = { kind: 'belt', i: k }; });
  const d = ED.drag = { ...(hit || { kind: 'none' }), id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
  // appui long : menu de l'astre (de la zone, de la ceinture), ou « ajouter ici » dans le vide
  clearTimeout(ED.lp);
  if (d.kind !== 'handle' && d.kind !== 'start') ED.lp = setTimeout(() => {
    if (ED.drag !== d || d.moved || ED.pinch || screen !== 'editor' || Lv !== EL()) return;
    d.menu = true;
    if (d.kind === 'body') bodyMenu(d.i, e.clientX, e.clientY);
    else if (d.kind === 'zone') zoneMenu(d.i, e.clientX, e.clientY);
    else if (d.kind === 'cru') cruMenu(d.i, e.clientX, e.clientY);
    else if (d.kind === 'belt') { selectThing({ kind: 'belt', i: d.i }); popMenu(e.clientX, e.clientY, 'Ceinture d’astéroïdes', [['⚙️', 'Régler', () => selectThing({ kind: 'belt', i: d.i })], ['⧉', 'Dupliquer', () => { if (edFull('belts', 'ceintures')) return; const b = Lv.belts[d.i]; Lv.belts.push({ ...b, r: Math.round(b.r + b.w + 40) }); changed(false); selectThing({ kind: 'belt', i: Lv.belts.length - 1 }); }], ['🗑', 'Supprimer', () => removeBelt(d.i), 'dan']]); }
    else addMenu(e.clientX, e.clientY);
  }, 480);
}

function editorPointerMove(e) {
  if (ED.ptrs.has(e.pointerId)) ED.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ED.pinch && ED.ptrs.size >= 2) {
    const [a, b] = [...ED.ptrs.values()], P = ED.pinch;
    const base = Math.min(W / WORLD_W, (ED.mapBottom - ED.top - 8) / worldH(EL()));
    const sc = Math.max(base * 0.12, Math.min(base * 8, P.scale * hyp(a.x - b.x, a.y - b.y) / P.d));
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, wx = (P.mx - P.ox) / P.scale, wy = (P.my - P.oy) / P.scale;
    setView(sc, mx - wx * sc, my - wy * sc);
    return;
  }
  const d = ED.drag;
  if (!d || e.pointerId !== d.id || d.menu) return;
  if (!d.moved && hyp(e.clientX - d.sx, e.clientY - d.sy) < 8) return;
  d.moved = true; clearTimeout(ED.lp);
  if (d.kind !== 'none' && d.kind !== 'start' && d.kind !== 'handle' && !selValid(EL(), { kind: d.kind, i: d.i })) { ED.drag = null; return; } // (il n'existe plus)
  if (d.kind === 'handle' && (!ED.sel || !selValid(EL(), ED.sel))) { ED.drag = null; return; }
  if (d.kind === 'none' || d.kind === 'belt') { // un doigt dans le vide (ou sur une ceinture) : déplacer la carte
    setView(scale, ox + e.clientX - d.lx, oy + e.clientY - d.ly);
    d.lx = e.clientX; d.ly = e.clientY;
    return;
  }
  const Lv = EL(), [wx, wy] = toWorld(e);
  const cx = Math.max(-LIMIT, Math.min(WORLD_W + LIMIT, wx)), cy = Math.max(-LIMIT, Math.min(worldH(Lv) + LIMIT, wy));
  if (d.kind === 'handle') { // poignées : taille de l'astre, de la zone, rayon et épaisseur de la ceinture
    const s = ED.sel, Bs = snapshot(Lv, 0);
    if (d.h === 'r') { const p = Lv.planets[s.i], b = Bs[s.i]; p.r = Math.round(Math.max(15, Math.min(300, hyp(cx - b.x, cy - b.y)))); if (p.orbit) placeMoon(Lv, s.i); placeTree(Lv, s.i); changed(true); }
    else if (d.h === 'ca') { const c = Lv.cru[s.i]; let a = Math.round(Math.atan2(wy - c.y, wx - c.x) * 180 / Math.PI); for (const q of [-180, -90, 0, 90, 180]) if (Math.abs(a - q) < 4) a = q; c.a = a; changed(false); }
    else if (d.h === 'zr') { const z = Lv.steps[s.i]; z.r = Math.round(Math.max(30, Math.min(300, hyp(cx - z.x, cy - z.y)))); changed(false); }
    else { const b = Lv.belts[s.i], bb = Bs.belts[s.i], [u, v] = beltLocal(bb, cx, cy), rr = hyp(u, v), host = Lv.planets[b.p];
      if (d.h === 'br') b.r = Math.round(Math.max(host.r + 30, Math.min(1600, rr)));
      else b.w = Math.round(Math.max(6, Math.min(300, Math.abs(rr - b.r) * 2)));
      changed(false); }
    return;
  }
  const grab = o => { if (d.ox === undefined) { d.ox = o.x - (d.sx - ox) / scale; d.oy = o.y - (d.sy - oy) / scale; } return [Math.max(-LIMIT, Math.min(WORLD_W + LIMIT, wx + d.ox)), Math.max(-LIMIT, Math.min(worldH(Lv) + LIMIT, wy + d.oy))]; }; // (tenu là où le doigt l'a pris : il ne saute pas)
  if (d.kind === 'body') {
    const p = Lv.planets[d.i], [mx, my] = grab(p);
    if (ED.sel === null || ED.sel.kind !== 'body' || ED.sel.i !== d.i) ED.sel = { kind: 'body', i: d.i }; // l'astre qu'on déplace devient le choisi
    if (p.orbit) { const q = Lv.planets[p.orbit.p]; p.orbit.a0 = +Math.atan2(my - q.y, mx - q.x).toFixed(4); p.orbit.d = Math.round(hyp(mx - q.x, my - q.y)); placeMoon(Lv, d.i); placeTree(Lv, d.i); }
    else { p.x = Math.round(mx); p.y = Math.round(my); placeTree(Lv, d.i); }
  } else if (d.kind === 'cru') { const c = Lv.cru[d.i]; if (d.ox === undefined) { const q = [(d.sx - ox) / scale, (d.sy - oy) / scale]; d.ox = c.x - q[0]; d.oy = c.y - q[1]; } if (!ED.sel || ED.sel.kind !== 'cru' || ED.sel.i !== d.i) ED.sel = { kind: 'cru', i: d.i }; c.x = Math.round(cx + d.ox); c.y = Math.round(cy + d.oy); }
  else if (d.kind === 'zone') { const s = Lv.steps[d.i], [mx, my] = grab(s); s.x = Math.round(mx); s.y = Math.round(my); }
  else if (d.kind === 'start') {
    // la fusée se pose sur la planète fixe la plus proche, à l'endroit du doigt
    let best = -1, bd = 1e9;
    Lv.planets.forEach((p, i) => { if (!startOk(Lv, i)) return; const dd = hyp(cx - p.x, cy - p.y) - p.r; if (dd < bd) { bd = dd; best = i; } });
    if (best >= 0) { const p = Lv.planets[best]; Lv.start = { p: best, a: +Math.atan2(cy - p.y, cx - p.x).toFixed(4) }; }
  }
  changed(false);
}

function editorPointerUp(e) {
  ED.ptrs.delete(e.pointerId); clearTimeout(ED.lp);
  if (ED.pinch) { if (ED.ptrs.size < 2) { ED.pinch = null; ED.drag = null; } return; }
  const d = ED.drag;
  if (!d || e.pointerId !== d.id) return;
  ED.drag = null;
  if (d.menu) return;
  if (d.moved) { if (d.kind !== 'none' && d.kind !== 'belt') renderPanel(); return; }
  const now = performance.now(), lt = ED.lastTap;
  ED.lastTap = { t: now, x: e.clientX, y: e.clientY, kind: d.kind };
  if (d.kind === 'none' && lt && lt.kind === 'none' && now - lt.t < 320 && hyp(e.clientX - lt.x, e.clientY - lt.y) < 30) { ED.lastTap = null; fitView(); return; } // double appui dans le vide : tout voir
  if (d.kind === 'body' || d.kind === 'zone' || d.kind === 'belt' || d.kind === 'cru') selectThing({ kind: d.kind, i: d.i });
  else if (d.kind === 'start') selectThing(ED.sel && ED.sel.kind === 'start' ? { kind: 'body', i: EL().start.p } : { kind: 'start' }); // (touchée une deuxième fois : la planète qui la porte)
  else if (d.kind === 'none') { if (ED.sel) { ED.sel = null; renderPanel(); } }
}

// ===== Dessin de la carte =====
function editorDraw() {
  const Lv = EL();
  L = Lv; skyLight = null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, ED.top, W, ED.mapBottom - ED.top); ctx.clip();
  const sk = Lv.sky && SKY[Lv.sky] ? Lv.sky : null, skK = sk && [sk, W, H, dpr].join(); // le ciel choisi, derrière la carte (atténué : la carte reste lisible)
  if (sk && !(skyCv && skyCv._ed === skK)) { skySeed = 7919; buildSky(); if (skyCv) skyCv._ed = skK; }
  skyLight = null;
  if (sk && skyCv) { ctx.globalAlpha = 0.55; ctx.drawImage(skyCv, 0, 0, W, H); ctx.globalAlpha = 1; }
  else for (const s of bgStars) { ctx.fillStyle = `rgba(255,255,255,${s.a})`; ctx.fillRect(s.x, s.y, s.s, s.s); }
  ctx.translate(ox, oy); ctx.scale(scale, scale);
  const lw = 1.5 / scale, sel = ED.sel;
  // cadre du monde visible
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = lw; ctx.setLineDash([6 / scale, 6 / scale]);
  ctx.strokeRect(0, 0, WORLD_W, worldH(Lv)); ctx.setLineDash([]);
  invalidate(Lv);
  const Bs = snapshot(Lv, 0);
  drawLight(Bs);
  // astre choisi : zone de gravité
  if (sel && sel.kind === 'body' && Bs[sel.i]) {
    const p = Bs[sel.i], o = influence(Bs, sel.i);
    const gr = ctx.createRadialGradient(p.x, p.y, p.r, p.x, p.y, o.soi);
    gr.addColorStop(0, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, o.soi, 0, Math.PI * 2); ctx.fill();
  }
  // zones des étoiles : décor (pâle), décomposition (orangé) et aspiration (rouge)
  Lv.planets.forEach((p, i) => {
    if (!p.star || !Bs[i]) return;
    for (const [k, c] of [['ez', 'rgba(255,230,180,0.22)'], ['dz', 'rgba(255,170,90,0.45)'], ['az', 'rgba(255,80,60,0.55)']]) {
      if (!(+p[k] > 1)) continue;
      ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.setLineDash([5 / scale, 5 / scale]); ctx.beginPath(); ctx.arc(Bs[i].x, Bs[i].y, p.r * p[k], 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
  });
  // orbites (et sens de rotation)
  Lv.planets.forEach((p, i) => {
    if (!p.orbit || !Bs[p.orbit.p]) return;
    const q = Bs[p.orbit.p], on = sel && sel.kind === 'body' && sel.i === i;
    ctx.strokeStyle = on ? 'rgba(255,214,10,0.6)' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = lw; ctx.setLineDash([3 / scale, 6 / scale]);
    ctx.beginPath(); ctx.arc(q.x, q.y, p.orbit.d, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    const a = p.orbit.a0 + (p.orbit.dir || 1) * 0.35, ax = q.x + Math.cos(a) * p.orbit.d, ay = q.y + Math.sin(a) * p.orbit.d;
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(ax, ay, 4 / scale, 0, Math.PI * 2); ctx.fill();
  });
  // zones d'objectif
  Lv.steps.forEach((s, i) => {
    if (s.type !== 'zone') return;
    const on = sel && sel.kind === 'zone' && sel.i === i;
    ctx.strokeStyle = on ? '#ffd60a' : '#fff'; ctx.lineWidth = on ? 2.5 / scale : lw; ctx.setLineDash([8 / scale, 6 / scale]);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = ctx.strokeStyle; ctx.font = `600 ${14 / scale}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), s.x, s.y);
  });
  drawBelts(Bs, performance.now() / 1000, 'back');
  Bs.forEach(b => drawBody(Bs, b));
  drawBelts(Bs, performance.now() / 1000, 'front');
  drawShadows(Bs);
  drawEdCru(Lv, sel);
  // ceinture choisie : son milieu et ses bords
  if (sel && sel.kind === 'belt' && Bs.belts && Bs.belts[sel.i]) {
    const b = Bs.belts[sel.i];
    for (const [rr, c, dsh] of [[b.r, 'rgba(255,214,10,0.9)', 0], [b.r - b.w / 2, 'rgba(255,214,10,0.5)', 1], [b.r + b.w / 2, 'rgba(255,214,10,0.5)', 1]]) {
      ctx.strokeStyle = c; ctx.lineWidth = 2 / scale; ctx.setLineDash(dsh ? [6 / scale, 5 / scale] : []);
      ctx.beginPath(); for (let k = 0; k <= 96; k++) { const [x, y] = beltPt(b, k / 96 * Math.PI * 2, rr); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  // numéros des astres (repères pour les listes)
  Bs.forEach(b => {
    const on = sel && sel.kind === 'body' && sel.i === b.i;
    if (on) { ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2.5 / scale; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 6 / scale, 0, Math.PI * 2); ctx.stroke(); }
    const big = b.r * scale > 26, k = (b.r + 9 / scale) * 0.71, lx = big ? b.x : b.x - k, ly = big ? b.y : b.y - k; // petit astre : son numéro à côté, pour ne pas le cacher
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.arc(lx, ly, 9 / scale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `700 ${10.5 / scale}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(b.i + 1), lx, ly + 0.5 / scale);
  });
  // solution du solveur
  if (ED.showHint && Lv.hint && !Lv.dirty) {
    if (!ED.hintCache) { const r = fly(Lv, Lv.hint, null); ED.hintCache = r.path; }
    ctx.strokeStyle = 'rgba(255,214,10,0.85)'; drawPath(ED.hintCache, [2, 5]);
  }
  // fusée au départ
  if (Lv.planets[Lv.start.p]) {
    const st = startState(Lv);
    if (sel && sel.kind === 'start') { ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2.5 / scale; ctx.beginPath(); ctx.arc(st.x, st.y, 22 / scale, 0, Math.PI * 2); ctx.stroke(); }
    drawRocket(st.x, st.y, st.ang, Math.max(1, 1.15 / scale), false);
  }
  // poignées de l'élément choisi
  for (const [k, hx, hy] of handlesOf(Lv, Bs)) {
    const r = HANDLE / scale;
    ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 2 / scale;
    ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#000'; ctx.font = `700 ${13 / scale}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(k === 'bw' ? '↕' : k === 'ca' ? '⟳' : '↔', hx, hy + 0.5 / scale);
  }
  ctx.restore();
}

// ===== Tutoriel des niveaux (bouton de l'accueil) =====
// 4 pages au plus, pour un joueur qui découvre : une image simple du jeu (tuto-n*.jpg) et deux phrases courtes
const TUTO = [
  { t: 'Le but', img: 'n1', p: ['Rejoins l’objectif écrit en haut de l’écran.', 'Ici : entrer dans le cercle pointillé.'] },
  { t: 'Piloter', img: 'n2', p: ['Pose le doigt dans le cercle du bas : le vaisseau part dans l’autre sens.', 'Loin du centre, ça pousse plus fort.'] },
  { t: 'Se poser', img: 'n3', p: ['Les astres t’attirent.', 'Arrive doucement, l’arrière d’abord : la croix passe au vert.'] },
  { t: 'Trois étoiles', html: 'stars', p: ['Une étoile pour réussir, une pour garder la moitié du gaz, une pour battre le chrono.', 'Bloqué ? Le <b>?</b> montre une solution.'] },
];
// nouveautés, au premier lancement du niveau 41 : 3 pages
const TUTO_NEW = [
  { t: 'Se stabiliser', img: 'n5', p: ['Au-dessus d’un astre qui tourne, reste immobile 3 s, l’arrière vers lui : tu tournes avec lui.'] },
  { t: 'L’énergie Gamma', img: 'n6', p: ['Près d’une étoile, la jauge <b>Gamma</b> se remplit.', 'Posé, le bouton <b>Gamma</b> pousse l’astre entier.'] },
  { t: 'Percuter, nourrir', img: 'n7', p: ['<b>Percuter</b> : lance un astre sur celui indiqué.', '<b>Nourrir</b> : offre-le à une étoile.'] },
];
// illustrations dessinées (sans image)
const TUTO_HTML = {
  stars: () => el('div', { style: 'display:flex;gap:14px;justify-content:center;align-items:flex-end;padding:26px 0' },
    ...[['🏁', 'Réussir'], ['⛽', '½ gaz'], ['⏱', 'Chrono']].map(([ic, t], k) => el('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:8px' },
      el('div', { style: `font-size:${k === 1 ? 64 : 52}px;color:#ffd60a;line-height:1;text-shadow:0 0 18px rgba(255,214,10,.45)` }, '★'),
      el('div', { style: 'font-size:22px' }, ic), el('div', { style: 'font-size:13px;color:rgba(255,255,255,.7)' }, t)))),
};

// tutoriel à glisser : les pages défilent au doigt (ou avec le bouton), points et bouton suivent la page affichée
// o : { pages, start, img(T), col (couleur du mode), head (libellé du compteur), back, onClose, onLast (dernière page vue), endTxt, onEnd }
function tutoDeck(o) {
  document.getElementById('tutoScr')?.remove();
  screen = 'tuto';
  const n = o.pages.length, col = o.col || '#fff';
  let cur = -1;
  const close = () => { document.getElementById('tutoScr')?.remove(); o.onClose(); };
  const pic = T => T.html ? TUTO_HTML[T.html]() : el('div', { style: 'display:flex;justify-content:center' }, el('img', { src: o.img(T), alt: '', draggable: false, style: `display:block;max-width:100%;max-height:min(42vh,max(140px,calc(100vh - 400px)));border-radius:18px;border:1px solid ${o.border || 'rgba(255,255,255,.12)'};box-shadow:0 10px 30px rgba(0,0,0,.5)` }));
  const track = el('div', { class: 'tutoTrack', style: 'flex:1;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;touch-action:pan-x;overscroll-behavior:contain;margin:0 -18px' },
    o.pages.map(T => el('div', { style: 'flex:0 0 100%;scroll-snap-align:center;scroll-snap-stop:always;display:flex;flex-direction:column;justify-content:center;gap:18px;padding:0 26px;text-align:center' },
      pic(T),
      el('h3', { style: `margin:0;font-size:24px;color:${col}` }, T.t),
      (() => { const d = el('div', { style: 'display:flex;flex-direction:column;gap:6px;font-size:17px;line-height:1.4;color:rgba(255,255,255,.88)' }); d.innerHTML = T.p.map(x => `<p style="margin:0">${x}</p>`).join(''); return d; })())));
  const count = el('span', { style: 'flex:1;text-align:right;color:rgba(255,255,255,.5);font-size:13px' });
  const dots = o.pages.map((_, i) => el('span', { style: 'width:8px;height:8px;border-radius:4px;transition:width .2s', onclick: () => go(i) }));
  const btn = el('button', { class: 'pri', style: 'flex:1;min-height:52px' });
  const go = i => track.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * track.clientWidth, behavior: 'smooth' });
  const show = i => {
    if (i === cur) return; cur = i;
    count.textContent = `${o.head ? o.head + ' · ' : ''}${i + 1} / ${n}`;
    dots.forEach((d, k) => { d.style.background = k === i ? col : 'rgba(255,255,255,.25)'; d.style.width = k === i ? '18px' : '8px'; });
    const last = i === n - 1; btn.textContent = last ? (o.endTxt || 'C’est parti !') : 'Suivant';
    btn.onclick = last ? () => { close(); if (o.onEnd) o.onEnd(); } : () => go(i + 1);
    if (last && o.onLast) o.onLast();
  };
  track.addEventListener('scroll', () => show(Math.round(track.scrollLeft / Math.max(1, track.clientWidth))), { passive: true });
  const scr = el('div', { id: 'tutoScr', class: 'ed', style: 'top:0;bottom:0;overflow:hidden;padding:calc(env(safe-area-inset-top) + 10px) 18px calc(env(safe-area-inset-bottom) + 16px);background:rgba(0,0,0,.92);display:flex;flex-direction:column;gap:14px' },
    el('div', { class: 'row' }, el('button', { onclick: close }, o.back), count),
    track,
    el('div', { style: 'display:flex;gap:6px;justify-content:center;align-items:center;min-height:16px' }, dots),
    el('div', { class: 'row' }, btn));
  document.body.append(scr);
  const st = Math.max(0, Math.min(n - 1, o.start || 0));
  track.scrollLeft = st * track.clientWidth; show(st);
}

function openTutorial(page = 0, intro = false) { // intro : les nouveautés, au lancement du niveau 41 (on revient ensuite au jeu)
  tutoDeck({ pages: intro ? TUTO_NEW : TUTO, start: page, img: T => `tuto-${T.img}.jpg`, head: intro ? 'Nouveautés' : '',
    back: intro ? '‹ Jouer' : '‹ Accueil', onClose: () => { screen = intro ? 'game' : 'home'; }, endTxt: intro ? 'Jouer' : undefined,
    onLast: intro ? null : () => tutoMark('orbite-tuto-lu') }); // lu jusqu'au bout
}
