// ===== QR code : dessiner celui d'un salon, et lire celui d'un autre téléphone (voir enligne.js) =====
// qrMake(texte) → tableau de lignes de 0 / 1 (mode octets, correction « M », versions 1 à 10 : largement assez pour un lien)
const QR_EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], QR_BL = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], QR_ALL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346]; // par version : octets de correction par bloc, nombre de blocs, octets en tout
const QR_AL = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]]; // les petits repères
function qrMake(txt) {
  const D = [...new TextEncoder().encode(txt)]; let v = 1; const cap = v => QR_ALL[v] - QR_EC[v] * QR_BL[v] - (v < 10 ? 2 : 3); while (v <= 10 && cap(v) < D.length) v++; if (v > 10) return null;
  const nd = QR_ALL[v] - QR_EC[v] * QR_BL[v], bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); };
  put(4, 4); put(D.length, v < 10 ? 8 : 16); for (const b of D) put(b, 8); put(0, Math.min(4, nd * 8 - bits.length)); while (bits.length % 8) bits.push(0); const by = []; for (let i = 0; i < bits.length; i += 8) by.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let k = 0; by.length < nd; k++) by.push(k % 2 ? 0x11 : 0xEC);
  // correction d'erreurs (Reed-Solomon), puis entrelacement des blocs
  const mul = (a, b) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >> 7) * 0x11D); z ^= (b >> i & 1) * a; } return z; }, ne = QR_EC[v], nb = QR_BL[v], G = new Array(ne).fill(0); G[ne - 1] = 1; for (let i = 0, r = 1; i < ne; i++, r = mul(r, 2)) for (let j = 0; j < ne; j++) { G[j] = mul(G[j], r); if (j + 1 < ne) G[j] ^= G[j + 1]; }
  const blk = [], sh = Math.floor(nd / nb), nl = nb - nd % nb; for (let i = 0, p = 0; i < nb; i++) { const d = by.slice(p, p += sh + (i >= nl ? 1 : 0)), r = new Array(ne).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); G.forEach((c, k) => { r[k] ^= mul(c, f); }); } blk.push([d, r]); }
  const out = []; for (let i = 0; i <= sh; i++) for (const [d] of blk) if (i < d.length) out.push(d[i]); for (let i = 0; i < ne; i++) for (const [, r] of blk) out.push(r[i]);
  // le dessin : repères, puis les données en zigzag
  const n = 17 + 4 * v, M = Array.from({ length: n }, () => new Array(n).fill(0)), F = Array.from({ length: n }, () => new Array(n).fill(false)), set = (x, y, b) => { M[y][x] = b ? 1 : 0; F[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4); }
  const A = QR_AL[v]; A.forEach((x, i) => A.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === A.length - 1) || (i === A.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const fmt = m => { let r = m; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const b = ((m << 10) | r) ^ 0x5412, g = i => b >> i & 1; for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); }; // (correction M : 00, puis le masque)
  fmt(0); if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1F25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, b >> i & 1); set(c, a, b >> i & 1); } }
  { let i = 0; for (let R = n - 1; R >= 1; R -= 2) { if (R === 6) R = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = R - j, y = (R + 1 & 2) === 0 ? n - 1 - k : k; if (!F[y][x]) { M[y][x] = i < out.length * 8 ? out[i >> 3] >> (7 - (i & 7)) & 1 : 0; i++; } } } }
  const MK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const flip = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MK[m](x, y) === 0) M[y][x] ^= 1; };
  const cost = () => { let p = 0, dark = 0; const T = M[0].map((_, x) => M.map(r => r[x])); for (const Q of [M, T]) for (const r of Q) { let run = 1; for (let i = 1; i <= n; i++) if (i < n && r[i] === r[i - 1]) run++; else { if (run >= 5) p += run - 2; run = 1; } const s = r.join(''); for (const t of ['10111010000', '00001011101']) for (let i = s.indexOf(t); i >= 0; i = s.indexOf(t, i + 1)) p += 40; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += M[y][x]; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) p += 3; } return p + Math.floor(Math.abs(dark * 20 / n / n - 10)) * 10; };
  let bm = 0, bc = 1e9; for (let m = 0; m < 8; m++) { flip(m); fmt(m); const c = cost(); if (c < bc) { bc = c; bm = m; } flip(m); } flip(bm); fmt(bm); return M;
}
function qrCanvas(txt, px) { // noir sur blanc, avec sa marge blanche : c'est ce que les appareils photo lisent le mieux
  const M = qrMake(txt); if (!M) return null; const n = M.length + 8, k = Math.max(2, Math.round(px * dpr / n)), c = el('canvas', { width: n * k, height: n * k, style: `position:static;display:block;width:${px}px;height:${px}px;border-radius:12px;image-rendering:pixelated` }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n * k, n * k); g.fillStyle = '#000'; M.forEach((r, y) => r.forEach((b, x) => { if (b) g.fillRect((x + 4) * k, (y + 4) * k, k, k); })); return c;
}

// ----- lire un QR code avec l'appareil photo, dans le jeu : sur iPhone, c'est la seule façon de rejoindre un salon dans l'appli installée -----
const QR_LIB = ['https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js', 'https://unpkg.com/jsqr@1.4.0/dist/jsQR.js'];
async function qrReader() { // lecteur du téléphone s'il en a un, sinon une petite bibliothèque chargée à ce moment-là
  if ('BarcodeDetector' in window) try { if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) { const d = new BarcodeDetector({ formats: ['qr_code'] }); return async v => (await d.detect(v)).map(q => q.rawValue); } } catch (e) {}
  if (!window.jsQR) await netScript(QR_LIB, () => window.jsQR);
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  return async v => { const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); g.drawImage(v, 0, 0, c.width, c.height); const r = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' }); return r ? [r.data] : []; };
}
async function qrScan(video, found, on) { // found(texte) : vrai si c'est le bon ; on() : faux quand il faut s'arrêter
  const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false }), stop = () => { st.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  if (!on()) { stop(); return; } try { video.srcObject = st; await video.play(); const read = await qrReader(); while (on()) { if (video.videoWidth) { let l = []; try { l = await read(video); } catch (e) {} if (on() && l.some(found)) break; } await new Promise(r => setTimeout(r, 140)); } } finally { stop(); }
}
