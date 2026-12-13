// Fonctionnement hors ligne. Changer VERSION à chaque mise à jour pour que les appareils récupèrent les nouveaux fichiers.
const VERSION = 'lisaneo-v1.8.1';
const LIBS = 'lisaneo-libs'; // pdf.js et Tesseract (versions figées), gardés entre les mises à jour
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'fonts/fonts.css', 'fonts/inter-latin.woff2', 'fonts/inter-latin-ext.woff2', 'fonts/inter-greek.woff2', 'fonts/inter-greek-ext.woff2', 'fonts/lora-latin.woff2', 'fonts/lora-latin-ext.woff2', 'fonts/lora-italic-latin.woff2', 'fonts/lora-italic-latin-ext.woff2',
  'icons/logo.svg', 'icons/icon-192-v3.png', 'icons/icon-512-v3.png', 'icons/apple-touch-icon-v3.png', 'icons/icon-maskable-512-v3.png',
  'js/boot.js', 'js/app.js', 'js/core/i18n.js', 'js/i18n/en.js', 'js/core/ui.js', 'js/core/store.js', 'js/core/text.js', 'js/core/srs.js', 'js/core/ai.js', 'js/core/bible.js', 'js/core/books.js', 'js/core/daily.js', 'js/core/sync.js', 'js/core/marks.js', 'js/core/goal.js', 'js/core/xref.js', 'js/core/words.js', 'js/core/links.js', 'js/core/wordorigin.js', 'js/core/wordnotes.js', 'js/core/plans.js', 'js/core/streak.js', 'js/core/wordshare.js', 'js/core/profile.js', 'js/core/readsize.js', 'js/core/prompts.js', 'js/core/level.js', 'js/core/mysteries.js', 'js/core/treasures.js', 'js/core/series/jesus.js', 'js/core/series/prophecies.js', 'js/core/series/hard.js', 'js/core/tour.js', 'js/core/toolhelp.js', 'js/core/speech.js', 'js/core/ocr.js', 'js/core/pack.js', 'js/core/slides.js', 'js/core/chat.js', 'js/core/themes.js', 'js/core/privacy.js', 'js/core/parcours.js', 'js/core/nav.js', 'js/core/sheet.js', 'js/lib/qrcode.mjs',
  'js/views/today.js', 'js/views/bible.js', 'js/views/me.js', 'js/views/mysteries.js', 'js/views/library.js', 'js/views/import.js', 'js/views/doc.js', 'js/views/review.js', 'js/views/progress.js', 'js/views/settings.js', 'js/views/guide.js', 'js/views/search.js', 'js/views/receive.js', 'js/views/word.js', 'js/views/pair.js', 'js/views/plans.js', 'js/views/wordshare.js', 'js/views/prompts.js', 'js/views/chat.js', 'js/views/privacy.js', 'js/views/parcours.js', 'js/views/share.js',
  'img/lavande-soleil.webp', 'img/collines-fleuries.webp', 'img/sentier-soleil.webp', 'img/table-fenetre.webp', 'img/ciel-verset.webp', 'img/amies-lecture.webp', 'img/grand-pere-fille.webp', 'img/groupe-terrasse.webp', 'img/femme-fenetre.webp', 'img/cartes-pastel.webp', 'img/cerisier-verset.webp', 'img/plage-story.webp', 'img/pont-ruisseau.webp', 'img/maison-jardin.webp', 'img/carnet-plume.webp',
  'img/tournesols-ete.webp', 'img/plage-turquoise.webp', 'img/ble-coquelicots.webp', 'img/lac-montagne.webp', 'img/montagne-neige.webp', 'img/sapins-neige.webp', 'img/givre-aurore.webp', 'img/chalet-neige.webp',
  'js/modules/index.js', 'js/modules/common.js', 'js/modules/reviewer.js', 'js/modules/summary.js', 'js/modules/quiz.js', 'js/modules/flashcards.js',
  'js/modules/mindmap.js', 'js/modules/sermon.js', 'js/modules/animation.js', 'js/modules/feynman.js', 'js/modules/compare.js', 'js/modules/references.js', 'js/modules/words.js', 'js/modules/export.js', 'js/modules/prompts.js', 'js/modules/observer.js'
];

self.addEventListener('install', e => {
  // cache: 'reload' : prendre les fichiers sur le serveur, jamais une ancienne copie gardée par le navigateur
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== LIBS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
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
