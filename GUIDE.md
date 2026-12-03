# Guide de Lisaneo — version 0.9.1

Lisaneo est une application gratuite pour étudier tout type de texte, et en particulier la Bible : fiches, quiz, flashcards, carte mentale, animation biblique et méthode Feynman, avec ou sans intelligence artificielle.

## Historique des versions
- **v0.9.1 (3 décembre 2026)** : **supprimer des textes depuis la bibliothèque** : corbeille sur chaque texte, bouton « Sélectionner » pour en supprimer plusieurs, « Vider la bibliothèque » (aussi dans Réglages → Données), et bouton **Annuler** pendant 10 secondes après chaque suppression. **Étude des mots bibliques plus facile à trouver** : nouvelle entrée **Mots** dans le menu, encart « Étudier un mot de la Bible » sur l'accueil avec des exemples, recherche possible **en français** (amour, grâce, alliance…), onglet Mots placé juste après Lire dans les passages bibliques. Corrections : le guide intégré en français affiche bien les nouveautés de la v0.9 ; pour respecter les droits d'auteur, les fiches des mots hébreux n'affichent plus la définition abrégée du lexique BDB (réservée par son éditeur) mais la glose de Tyndale House et le dictionnaire de Strong.
- **v0.9 (2 décembre 2026)** : étude des **mots hébreux et grecs** de la Bible. Nouvel onglet **Mots** dans les passages bibliques : le texte original mot à mot (hébreu, araméen ou grec) avec translittération, sens en contexte et numéro Strong. **Fiche de chaque mot** : étymologie et mots de la même famille, première occurrence, évolution de l'Ancienne à la Nouvelle Alliance (avec les équivalents de la Septante), occurrences dans les textes prophétiques et eschatologiques, synthèse exégétique avec l'IA (facultative, à vérifier). **Recherche par numéro Strong**, translittération ou sens. **Flashcards de vocabulaire** hébreu et grec.
- **v0.8.1 (2 décembre 2026)** : le choix de la langue est visible dès l'ouverture : boutons **FR | EN** en haut de chaque écran.
- **v0.8 (2 décembre 2026)** : Lisaneo parle **français et anglais**. Choix de la langue dans Réglages → Apparence (l'anglais est proposé automatiquement si votre appareil est en anglais). Interface, guide, fiches, quiz, flashcards, cartes mentales et réponses de l'IA sont préparés dans la langue choisie. Nouvelle Bible libre de droits : **King James Version** (anglais), disponible dans les deux langues, avec la lecture audio et le comparateur. Références bibliques reconnues en français comme en anglais (« Jean 3:16 » ou « John 3:16 »).
- **v0.7 (2 décembre 2026)** : nouvel onglet **Exporter** dans chaque texte. **Dossier PDF** à composer (texte, surlignages et notes, fiche, plan, animation, carte mentale, quiz avec corrigé, flashcards), **diaporama plein écran** pour projeter le texte ou vos contenus, et **partage par lien, QR code ou fichier** : la personne qui l'ouvre retrouve le texte et tout ce que vous avez préparé dans sa propre bibliothèque, sans compte ni serveur.
- **v0.6 (2 décembre 2026)** : **import de PDF et de photos**. Le texte d'un PDF est lu directement ; celui d'une photo ou d'un PDF scanné est reconnu automatiquement (plusieurs photos à la suite possibles, appareil photo du téléphone, 7 langues), puis vous le relisez avant de l'ajouter. Tout se fait sur votre appareil : le document n'est envoyé nulle part. Correction : le bouton « Arrêter » de la lecture audio ne s'affiche plus avant le début de la lecture.
- **v0.5 (2 décembre 2026)** : outils Bible. **Comparateur de versions** (Segond 1910, Darby, Martin et votre propre texte, verset par verset, mots différents soulignés) ; **références croisées** pour chaque verset (passages liés classés par pertinence, à lire et ajouter à la bibliothèque en un clic) ; **lecture audio** de tout texte avec la voix de votre appareil (vitesse et voix réglables, verset ou phrase en cours surligné).
- **v0.4 (2 décembre 2026)** : **surlignage et notes** dans le texte (4 couleurs, notes personnelles, liste récapitulative) ; **recherche d'un mot** dans tous vos textes (accents et majuscules ignorés) ; **mode examen chronométré** avec correction détaillée ; **quiz de rattrapage** sur vos erreurs ; **objectif quotidien** affiché sur l'accueil ; **rappel quotidien** à ajouter à votre agenda ; pastille du nombre de cartes à réviser sur l'icône de l'application installée (selon les appareils).
- **v0.3.2 (2 décembre 2026)** : dans le quiz, le score se met à jour dès que vous répondez (et non plus à la question suivante).
- **v0.3.1 (2 décembre 2026)** : si Gemini Flash est surchargé ou trop lent, Lisaneo bascule automatiquement sur Gemini Flash-Lite ; une demande ne peut plus rester bloquée plus d'une minute et demie ; message clair en cas de surcharge.
- **v0.3 (2 décembre 2026)** : Lisaneo est en ligne sur https://lisaneo-app.github.io/lisaneo/. **Google Gemini (gratuit) devient le fournisseur d'IA par défaut** : modèles « Gemini Flash », « Flash-Lite » et « Pro » qui suivent automatiquement la dernière version, choix automatique d'un autre modèle si celui demandé est retiré, nouvelle tentative automatique quand le quota par minute est atteint, messages d'erreur plus clairs (quota, clé invalide, réponse coupée). Icône Android corrigée.
- **v0.2 (2 décembre 2026)** : l'application prend son nom définitif, **Lisaneo** (nom vérifié : domaines libres, aucune marque déposée à l'INPI). Nom affiché dans l'application, l'icône installée et le guide. Les sauvegardes et la synchronisation de la v0.1 restent reconnues.
- **v0.1 (1er décembre 2026)** : première version (nom de travail « Étude »). Bibliothèque, Bible en ligne (Segond 1910, Darby, Martin), fiches, quiz, flashcards à répétition espacée, carte mentale, animation biblique, méthode Feynman, progrès, IA facultative (Claude, OpenAI, Gemini), sauvegarde et synchronisation gratuites, installation sur téléphone.

## 1. Installer l'application
- **Android (Chrome)** : ouvrez l'adresse de l'application, menu ⋮ → « Installer l'application » (ou « Ajouter à l'écran d'accueil »).
- **iPhone / iPad (Safari)** : ouvrez l'adresse dans Safari, bouton Partager → « Sur l'écran d'accueil ».
- **Ordinateur (Chrome, Edge)** : icône d'installation à droite de la barre d'adresse.
- Une fois installée, l'application s'ouvre en plein écran et fonctionne hors ligne (sauf IA, synchronisation et téléchargement de nouveaux passages bibliques).

## 2. Choisir la langue
- Boutons **FR | EN** en haut de chaque écran (à côté du globe) : touchez la langue voulue, l'application se recharge aussitôt dans cette langue.
- Le même choix existe aussi dans Réglages → Apparence → **Langue / Language**.
- Au premier lancement, Lisaneo suit la langue de l'appareil (français si l'appareil est en français, anglais sinon).
- Les nouveaux contenus (fiches, quiz, flashcards, cartes mentales, animations, retours Feynman, réponses de l'IA) sont préparés dans la langue choisie. Ce qui existe déjà n'est pas traduit : regénérez-le si besoin.
- Le choix de la langue est propre à chaque appareil.

## 3. Ajouter un texte
- **Bible** : choisissez la version (Segond 1910, Darby, Martin ou, en anglais, King James Version), le livre, le chapitre et éventuellement les versets, ou tapez une référence (« Jean 3:16-21 », « Ps 23 », « 1 Co 13 » ; les noms anglais comme « John 3:16 » sont aussi reconnus). Les chapitres lus restent disponibles hors ligne.
- **Coller** : collez un texte (cours, article, livre, notes…).
- **Segond 21 et versions sous droits** : elles ne sont jamais incluses. Si vous en possédez une, collez vous-même le passage (type « Passage biblique », version « Segond 21 »).
- **PDF, photo** :
  - **PDF** : « Choisir un fichier ». Le texte du PDF est lu directement, page par page. Si le PDF est scanné (pages en image), le texte est reconnu automatiquement (jusqu'à 40 pages scannées par import).
  - **Photos** : « Prendre une photo » (appareil photo du téléphone) ou « Choisir un fichier » pour des images déjà enregistrées. Ajoutez autant de pages que nécessaire (une miniature apparaît pour chacune, la croix la retire), puis « Lire le texte ». Choisissez la langue du texte (français par défaut, anglais, allemand, espagnol, italien, portugais).
  - **Fichier texte** : .txt ou .md.
  - Le texte obtenu s'affiche dans un formulaire : **relisez-le et corrigez-le** (la reconnaissance peut confondre des lettres, surtout sur une photo floue ou une écriture manuscrite), donnez-lui un titre, puis « Ajouter à ma bibliothèque ». Le bouton « Annuler » arrête une lecture en cours.
  - Conseils photo : page bien à plat, éclairage sans reflet, photo prise bien en face, une page par photo.
  - Les outils de lecture (environ 5 Mo) se téléchargent au premier usage, puis restent sur l'appareil.
- **Texte partagé avec vous** : ouvrez simplement le lien reçu ; ou, pour un fichier « .lisaneo », Ajouter → PDF, photo → « Choisir un fichier ». Un aperçu indique ce que contient le paquet ; rien n'est ajouté tant que vous n'avez pas touché « Ajouter à ma bibliothèque ». Le texte arrive comme un nouveau texte (vos propres textes ne sont jamais modifiés) et ses flashcards repartent à zéro.

## 4. Gérer sa bibliothèque
- **Supprimer un texte** : sur l'accueil, touchez la corbeille à droite du texte, puis confirmez. Vous pouvez aussi le faire depuis le texte lui-même (bouton « Supprimer » sous le texte).
- **Supprimer plusieurs textes** : touchez « Sélectionner » au-dessus de la liste, cochez les textes (ou « Tout cocher »), puis « Supprimer la sélection ». « Terminer » quitte la sélection.
- **Vider la bibliothèque** : en mode sélection ou dans Réglages → Données. Tous les textes sont supprimés avec leurs fiches, quiz et flashcards ; vos réglages sont conservés.
- **Annuler** : après chaque suppression, un message propose « Annuler » pendant 10 secondes.
- Si la synchronisation est active, une suppression s'applique aussi à vos autres appareils.

## 5. Étudier un mot hébreu ou grec en 3 étapes
1. Ouvrez **Mots** dans le menu (ou l'encart « Étudier un mot de la Bible » sur l'accueil).
2. Tapez un mot en français (amour, grâce, alliance, salut…), un numéro Strong (H7225, G26), une translittération (agapē, shalom) ou le mot hébreu ou grec, puis touchez le mot voulu dans la liste.
3. Sa **fiche** s'ouvre : étymologie et mots de la même famille, première occurrence, évolution dans l'Ancienne puis la Nouvelle Alliance (avec la Septante), perspective eschatologique, et synthèse avec l'IA si vous le souhaitez.

Autre chemin : dans un **passage biblique** de votre bibliothèque (ajouté par Ajouter → Bible), l'onglet **Mots**, juste après Lire, montre chaque verset mot à mot dans sa langue d'origine : touchez un mot pour ouvrir sa fiche. Cet onglet n'apparaît pas pour les autres textes (cours, articles…).

## 6. Étudier un texte : les modules
- **Lire** : texte avec numéros de versets, modification, impression. **Surligner** : sélectionnez un passage (appui long sur téléphone), puis touchez une couleur ou « Note ». Touchez un passage surligné pour changer sa couleur, écrire ou modifier sa note, ou le supprimer. Vos surlignages et notes sont listés sous le texte, se synchronisent avec vos autres appareils et apparaissent à l'impression.
- **Fiche** : synthèse structurée (idée principale, idées clés, mots-clés, versets clés). Modifiable et imprimable en PDF.
- **Quiz** : QCM. Sans IA : textes à trous tirés des phrases importantes. Avec IA : vraies questions de compréhension. Deux modes : **Entraînement** (correction immédiate, score mis à jour à chaque réponse) et **Examen chronométré** (30 secondes par question, pas de correction avant la fin, puis correction détaillée ; une question sans réponse compte comme une erreur). À la fin, le **quiz de rattrapage** reprend seulement vos erreurs ; il reste proposé en haut du quiz tant que vous ne l'avez pas refait. Vos erreurs peuvent devenir des flashcards en un clic.
- **Flashcards** : recto/verso avec répétition espacée (comme Anki). Après chaque carte, notez-vous : À revoir, Difficile, Bien, Facile. Le délai avant la prochaine révision s'adapte.
- **Carte mentale** : idées du texte en arbre coloré. Modifiable (une idée par ligne, deux espaces pour une sous-idée), téléchargeable en image SVG.
- **Animation** : séance clé en main pour enfants, ados, adultes ou familles : brise-glace, lecture vivante, questions, activité, prière, matériel.
- **Feynman** : expliquez le texte avec vos mots ; l'application repère les notions oubliées (ou l'IA vous fait un retour détaillé avec une note sur 10).
- **Écouter** (dans Lire) : bouton « Écouter » au-dessus du texte. La lecture utilise la voix intégrée à votre appareil : gratuite, sans compte, souvent hors ligne. Un passage biblique est lu verset par verset, un autre texte phrase par phrase ; le morceau en cours est surligné. Boutons Pause / Reprendre et Arrêter, choix de la vitesse et, s'il y en a plusieurs, de la voix. La langue de lecture suit celle du texte (une King James est lue avec une voix anglaise). Sur certains appareils, il faut d'abord installer la voix de la langue voulue dans les réglages du téléphone.
- **Comparer** (passages bibliques) : le même passage dans les versions libres de droits (Segond 1910, Darby, Martin, King James) et dans votre propre texte s'il s'agit d'une autre version (par exemple une Segond 21 collée par vous). Cochez ou décochez les versions à afficher. Les mots qui diffèrent de la première version affichée sont soulignés (seulement entre versions de la même langue). Le passage est reconnu grâce au titre du texte (« Jean 3:16-18 »).
- **Références** (passages bibliques) : pour chaque verset, les passages liés de toute la Bible, les plus pertinents d'abord (jusqu'à 8 par verset). Touchez une référence pour lire le verset, puis « Ajouter à ma bibliothèque » pour l'étudier. Les références d'un livre se téléchargent une fois puis restent disponibles hors ligne. Source : OpenBible.info (licence CC-BY).
- **Mots** (passages bibliques) : le passage dans sa langue d'origine, mot à mot. Sous chaque mot hébreu, araméen ou grec : sa translittération, son sens en contexte (en anglais, langue des lexiques libres) et son numéro Strong. Touchez un mot pour ouvrir sa **fiche** :
  - **Étymologie et sens** : origine selon le dictionnaire de Strong, définition, traductions dans la King James, mots de la même famille, définition complète du lexique (Brown-Driver-Briggs abrégé pour l'hébreu, Abbott-Smith pour le grec).
  - **Première occurrence** : le premier verset où le mot apparaît, avec le mot repéré dans le texte original.
  - **Évolution dans l'Écriture** : nombre de versets par ensemble de livres (Pentateuque, livres historiques, poétiques, prophètes, puis évangiles, Actes, épîtres, Apocalypse) ; touchez une ligne pour la liste des références et une référence pour lire le verset. Les **équivalents de la Septante** relient un mot hébreu à ses traductions grecques (et inversement) pour le suivre de l'Ancienne à la Nouvelle Alliance.
  - **Perspective eschatologique** : ses occurrences dans une liste indicative de passages prophétiques et eschatologiques (Daniel, Ézéchiel 37-48, Zacharie 12-14, Matthieu 24-25, 1 Thessaloniciens 4-5, Apocalypse…).
  - **Synthèse exégétique avec l'IA** (facultative) : étymologie, première mention, Ancienne Alliance, Nouvelle Alliance, perspective eschatologique et questions de méditation, à partir des données réelles. Elle est marquée « à vérifier » : l'IA peut se tromper, surtout sur l'interprétation.
  - Boutons **Ajouter aux flashcards** et **Imprimer / PDF**. Le bouton « Flashcards du vocabulaire de ce passage » crée d'un coup les cartes des noms, verbes et adjectifs du passage, rangées dans le texte « Vocabulaire biblique (hébreu et grec) » de votre bibliothèque.
  - Les données de chaque livre se téléchargent une fois puis restent disponibles hors ligne. Sources : STEPBible.org (Tyndale House, licence CC BY 4.0) et dictionnaire de Strong (domaine public, version OpenScriptures sous licence CC BY-SA).
- **Exporter** :
  - **Dossier PDF** : cochez ce que vous voulez (texte, surlignages et notes, fiche, plan, animation, carte mentale, quiz avec ou sans corrigé, flashcards), puis « Créer le PDF » et, dans la fenêtre d'impression, « Enregistrer au format PDF » (ou imprimez directement). La mise en page est toujours claire, même en mode sombre.
  - **Diaporama** : choisissez le texte ou un contenu préparé, puis « Lancer le diaporama ». Diapositive suivante : flèche droite, espace, toucher l'écran ou balayer vers la gauche ; précédente : flèche gauche ou balayer vers la droite. Pour le quiz et les flashcards, la réponse apparaît au pas suivant. Bouton plein écran (touche F), Échap pour quitter. Le texte s'ajuste automatiquement à la taille de l'écran.
  - **Partager** : cochez ce que vous joignez au texte, puis « Copier le lien » (à coller dans un message ou un e-mail), « Envoyer… » sur téléphone, « QR code » (à scanner avec l'appareil photo d'un téléphone, affichable en grand ou enregistrable en image ; créé dans l'application, sans service extérieur) ou « Télécharger le fichier » (.lisaneo) pour les textes très longs. Un QR code ne peut contenir qu'un texte assez court : s'il est trop long, joignez moins de contenus (le quiz et les flashcards prennent le plus de place). Vos surlignages et notes ne sont inclus que si vous cochez la case ; votre progression de révision n'est jamais partagée. Pour une version biblique sous droits (Segond 21…), ne partagez qu'avec des personnes qui la possèdent aussi.

Les modules Fiche à Feynman proposent « Générer (sans IA) » et, si une clé est configurée, « Générer avec l'IA ».

## 7. Réviser et suivre ses progrès
- **Chercher un mot hébreu ou grec** : menu **Mots** (voir la partie 5), tapez un mot français, un numéro Strong (H7225, G26), une translittération (shalom, agapē) ou un sens anglais (love, grace). Les boutons « mots les plus fréquents » affichent les mots courants de chaque langue et créent en un clic les flashcards des 50 plus fréquents.
- **Rechercher dans mes textes** : depuis l'accueil, bouton « Rechercher dans mes textes ». Lisaneo cherche un mot dans tous vos textes, sans tenir compte des accents ni des majuscules (« pere » trouve « père »), et indique le verset. Touchez un résultat pour ouvrir le texte avec le mot surligné.
- **Objectif du jour** : nombre de cartes révisées et de questions de quiz répondues dans la journée, affiché sur l'accueil (réglable dans Réglages → Objectif et rappel ; 0 pour le masquer).
- **Rappel quotidien** : Réglages → Objectif et rappel → choisissez l'heure puis « Ajouter le rappel à mon agenda ». Ouvrez le fichier téléchargé : votre agenda (Google Agenda, Calendrier Apple, Outlook…) vous préviendra chaque jour, même application fermée. Pour l'arrêter, supprimez l'événement « Lisaneo : moment de révision ».
- **Réviser** : toutes les cartes du jour, tous textes confondus. Le chiffre sur l'onglet indique les cartes en attente.
- **Progrès** : jours d'affilée, moyenne aux quiz, cartes acquises, activité des 14 derniers jours.

## 8. Connecter l'IA (facultatif)
- Réglages → Intelligence artificielle → choisissez le fournisseur et collez votre clé, puis « Enregistrer » et « Tester la connexion ».
- **Gemini (gratuit, recommandé pour commencer)** : sur aistudio.google.com, connecté avec votre compte Google, ouvrez « Get API key » puis « Create API key ». Aucune carte bancaire n'est demandée. Copiez la clé (elle commence par « AIza ») et collez-la dans Lisaneo. Modèle conseillé : **Gemini Flash**. Si le quota gratuit est atteint, patientez une minute ou passez à **Gemini Flash-Lite** (quota plus large).
- **Claude** : la clé se crée sur console.anthropic.com (API Keys). Attention : l'API est facturée à l'usage, séparément de l'abonnement Claude Pro. Ajoutez quelques euros de crédit et fixez un plafond de dépenses. Modèles : Claude Opus 5.5 (le plus capable), Sonnet 5.5 (plus rapide, moins cher), Haiku 5.5 (très économique).
- **OpenAI** : platform.openai.com (payant à l'usage).
- La clé reste sur l'appareil, n'est jamais synchronisée, et n'est envoyée qu'au fournisseur choisi : collez-la sur chaque appareil (ordinateur, téléphone, tablette). Ne la partagez jamais.

## 9. Sauvegarder et synchroniser
- **Exporter / Importer** : un fichier contient tout. L'import fusionne sans écraser les éléments plus récents.
- **Synchronisation automatique (gratuite)** : via un Gist privé GitHub. Créez un jeton GitHub avec la seule permission « gist », collez-le dans Réglages sur chaque appareil, puis « Synchroniser maintenant ». Cochez la synchronisation à l'ouverture si vous le souhaitez.
- En cas de modification sur deux appareils, la version la plus récente de chaque élément l'emporte.
- « Tout effacer sur cet appareil » vide uniquement cet appareil (à ne pas confondre avec « Vider la bibliothèque », qui supprime vos textes partout) ; si la synchronisation est active, une prochaine synchronisation rapatriera les données du Gist.

## 10. Confidentialité
- Pas de compte, pas de publicité, pas de serveur : vos données restent dans votre navigateur (et dans votre Gist privé si vous activez la synchronisation).
- Le texte n'est envoyé au fournisseur d'IA que lorsque vous appuyez sur un bouton IA.
- Les PDF et photos importés sont lus sur votre appareil : ils ne sont envoyés à aucun service.
- Un lien de partage contient le texte lui-même, compressé, après le signe « # » de l'adresse : cette partie n'est jamais transmise au site, elle ne passe que par la messagerie que vous choisissez. Toute personne qui a le lien peut lire le texte : partagez-le comme vous partageriez le document.

## 11. Pour faire évoluer l'outil (développeurs)
- Application web statique, sans compilation : HTML, CSS, JavaScript (modules ES).
- `css/app.css` : toutes les couleurs de la charte en tête de fichier.
- `js/core/` : stockage (IndexedDB), IA, Bible, répétition espacée, synchronisation, analyse de texte.
- `js/core/ocr.js` : lecture des PDF (pdf.js) et reconnaissance du texte des photos (Tesseract.js), chargés depuis cdn.jsdelivr.net en versions figées au premier usage, puis gardés en cache par `sw.js`.
- `js/core/pack.js` : paquets de partage (lien compressé ou fichier .lisaneo, contrôle des paquets reçus). `js/core/slides.js` : diaporama. `js/modules/export.js` : onglet Exporter (dossier PDF via l'impression du navigateur). `js/views/receive.js` : réception d'un paquet. `js/lib/qrcode.mjs` : génération des QR codes (bibliothèque libre de Kazuhiko Arase, licence MIT). **Les liens et QR codes contiennent l'adresse du site : ne pas changer d'adresse (domaine, nom du dépôt) sans prévoir une redirection.**
- `data/words/` : texte original mot à mot et lexiques (v0.9), fabriqués par `data/words-build.js` à partir de STEPBible-Data (CC BY 4.0) et du Strong JSON d'OpenScriptures (CC BY-SA) : `b/<livre>.json` (mots de chaque verset), `e/H<n>.json` et `e/G<n>.json` (fiches par tranche de 250 numéros, avec les occurrences), `index-H.json` et `index-G.json` (recherche). Code : `js/core/words.js`, `js/modules/words.js` (onglet Mots), `js/views/word.js` (fiche et recherche, adresse `#/mot/H7225`).
- `data/xref/` : références croisées (un fichier par livre, 1 = Genèse … 66 = Apocalypse), tirées d'OpenBible.info (CC-BY).
- **Langues** : `js/core/i18n.js`. Le français est écrit directement dans le code (`t('Ajouter un texte')`) ; chaque autre langue est un fichier `js/i18n/<code>.js` qui associe chaque phrase française à sa traduction, chargé seulement si cette langue est choisie (le guide anglais y figure sous la clé `__guide`). Pour ajouter une langue : copier `js/i18n/en.js`, traduire les valeurs, l'inscrire dans `LANGS` (dans `i18n.js`) et dans `sw.js`. `js/boot.js` charge la langue avant le reste de l'application.
- `js/modules/` : un fichier par module d'étude. Pour en ajouter un, créer le fichier et l'inscrire dans `js/modules/index.js`.
- `sw.js` : fonctionnement hors ligne. **À chaque nouvelle version, changer le numéro `VERSION` dans `sw.js` et `APP_VERSION` dans `js/app.js`**, et ajouter une ligne dans l'historique ci-dessus.
- Les anciens identifiants internes de la v0.1 (base de données « etude-app ») sont volontairement conservés pour ne pas perdre de données.
- Hébergement gratuit conseillé : GitHub Pages, Netlify ou Cloudflare Pages (HTTPS obligatoire pour l'installation).
