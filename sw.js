// Fonctionnement hors ligne. Changer VERSION à chaque mise à jour pour que les appareils récupèrent les nouveaux fichiers.
const VERSION = 'lisaneo-v1.5.1';
const LIBS = 'lisaneo-libs'; // pdf.js et Tesseract (versions figées), gardés entre les mises à jour
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'icons/logo.svg', 'icons/icon-192-v2.png', 'icons/icon-512-v2.png', 'icons/apple-touch-icon-v2.png', 'icons/icon-maskable-512-v2.png',
  'js/boot.js', 'js/app.js', 'js/core/i18n.js', 'js/i18n/en.js', 'js/core/ui.js', 'js/core/store.js', 'js/core/text.js', 'js/core/srs.js', 'js/core/ai.js', 'js/core/bible.js', 'js/core/books.js', 'js/core/daily.js', 'js/core/sync.js', 'js/core/marks.js', 'js/core/goal.js', 'js/core/xref.js', 'js/core/words.js', 'js/core/wordnotes.js', 'js/core/plans.js', 'js/core/streak.js', 'js/core/wordshare.js', 'js/core/profile.js', 'js/core/readsize.js', 'js/core/prompts.js', 'js/core/level.js', 'js/core/mysteries.js', 'js/core/treasures.js', 'js/core/series/jesus.js', 'js/core/series/prophecies.js', 'js/core/series/hard.js', 'js/core/tour.js', 'js/core/toolhelp.js', 'js/core/speech.js', 'js/core/ocr.js', 'js/core/pack.js', 'js/core/slides.js', 'js/core/chat.js', 'js/core/parcours.js', 'js/lib/qrcode.mjs',
  'js/views/today.js', 'js/views/bible.js', 'js/views/me.js', 'js/views/mysteries.js', 'js/views/library.js', 'js/views/import.js', 'js/views/doc.js', 'js/views/review.js', 'js/views/progress.js', 'js/views/settings.js', 'js/views/guide.js', 'js/views/search.js', 'js/views/receive.js', 'js/views/word.js', 'js/views/pair.js', 'js/views/plans.js', 'js/views/wordshare.js', 'js/views/prompts.js', 'js/views/chat.js', 'js/views/parcours.js',
  'js/modules/index.js', 'js/modules/common.js', 'js/modules/reviewer.js', 'js/modules/summary.js', 'js/modules/quiz.js', 'js/modules/flashcards.js',
  'js/modules/mindmap.js', 'js/modules/sermon.js', 'js/modules/animation.js', 'js/modules/feynman.js', 'js/modules/compare.js', 'js/modules/references.js', 'js/modules/words.js', 'js/modules/export.js', 'js/modules/prompts.js', 'js/modules/observer.js'
];

self.addEventListener('install', e => {
  // cache: 'reload' : prendre les fichiers sur le serveur, jamais une ancienne copie gardée par le navigateur
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'lisaneo-fonts' && k !== LIBS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Polices Google : mises en cache au premier passage
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('lisaneo-fonts').then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      try { const r = await fetch(e.request); c.put(e.request, r.clone()); return r; } catch { return new Response('', { status: 504 }); }
    }));
    return;
  }
  // Outils de lecture PDF / photos : téléchargés au premier usage puis gardés (URL avec numéro de version)
  if (url.hostname === 'cdn.jsdelivr.net' && /^\/npm\/(pdfjs-dist|tesseract\.js|tesseract\.js-core|@tesseract\.js-data\/[a-z_]+)@\d/.test(url.pathname)) {
    e.respondWith(caches.open(LIBS).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  if (url.origin !== location.origin) return; // IA, Bible, GitHub : toujours en direct
  // Fichiers de l'application : cache d'abord, réseau en secours
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match('index.html'))));
});
