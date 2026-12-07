# Définitions françaises des mots (v1.6.1) : data/words/d/<H|G><n>.json, par tranche de 250 numéros Strong (comme e/).
# Source : lexique français du projet « Bible Strong » (github.com/Joel237-code/bible-strong, docs/data/lex-fr-*.json) :
#   grec  : adaptation de STEPBible TBESG / Abbott-Smith (CC BY 4.0) et, pour certaines fiches, du LSJ 1940 (Perseus, CC BY-SA 4.0) ;
#   hébreu : adaptation du dictionnaire de Strong, édition Open Scriptures (CC BY-SA 3.0). Les définitions TBESH n'y figurent pas.
# Fiches écartées : celles qui citent la Septante de Rahlfs / Eliran Wong (licence non commerciale CC BY-NC-SA).
# Format : { clé: [[définition, état], …] } ; état « r » = relue (rédaction éditoriale vérifiée sur la source), « a » = traduction automatique.
# Usage : python3 defs-build.py <dossier lex-fr> <data/words>
import json, glob, re, sys, os, collections
SRC, W = sys.argv[1], sys.argv[2]
E = {}
for f in glob.glob(W + '/e/*.json'): E.update(json.load(open(f)))
D = {}
for f in glob.glob(SRC + '/*.json'): D.update(json.load(open(f)))
NC = re.compile(r'Rahlfs|Eliran', re.I)
VERB = re.compile(r'^(?:pour|à|de|d\')\s*(?=(?:se |s\'|l\'|le |la |les |en |y |ne |faire |être |avoir |)\w+(?:er|ir|re|oir)\b)', re.I)

def reviewed(x):
    m = x.get('summary_method', '')
    return bool(x.get('review_status') or x.get('editorial_revision') or x.get('lexical_reference') or x.get('post_edit')) or not m.startswith('extrait automatique')

def clean(x, lang):
    t = x['definition_fr'].replace('\r', '')
    t = re.sub(r'\s*†?\s*\((?:AS|ML)\)\s*$', '', t.strip())
    t = re.sub(r'\s*\((?:MM, VGT|voir MM)[^()]*(?:\([^()]*\)[^()]*)*\)', '', t)
    t = re.sub(r'\[en LXX[^\]]*\]\s*;?', '', t)
    t = re.sub(r'\bà partir (?=[HG]\d)', 'de ', t)
    lines = [l.strip() for l in t.split('\n')]
    if lang == 'H' and any(l.startswith('Équivalents KJV') for l in lines):
        # 1re ligne = origine (déjà donnée par « Origine ») ; « Équivalents KJV » = vocabulaire de la King James.
        lines = [l for l in lines if not l.startswith('Équivalents KJV')]
        if len(lines) > 1 and re.search(r'[HG]\d|racine|origine|dérivation|correspondant', lines[0]): lines = lines[1:]
    if lang == 'G' and not reviewed(x) and lines and re.match(r'^[Ͱ-Ͽἀ-῿]', lines[0]): lines = lines[1:]  # ligne du lemme
    lines = [VERB.sub('', l) if i == 0 or re.match(r'^\(?\d+\.|\([a-z]\)', l) else l for i, l in enumerate(lines)]
    lines = [re.sub(r'^(\(?\d+\.|\([a-z]\))\s*(?:pour|à|de)\s+(?=\w+(?:er|ir|re|oir)\b)', r'\1 ', l) for l in lines]
    t = '\n'.join(l for l in lines if l and l not in ('—', ';', ',')).strip()
    # Tournures récurrentes de la traduction automatique (anglais « properly », « to + verbe », « figuratively »).
    t = re.sub(r'(^|\n|; )(?:correctement|à juste titre|proprement|convenablement),\s*', r'\1au sens propre, ', t)
    t = re.sub(r"(c'est-à-dire |; |, |\n|^)(?:pour|à) (?=(?:se |s'|l'|le |la |les |en |y |ne |faire |être |avoir |)\w+(?:er|ir|re|oir)\b)", r'\1', t)
    t = re.sub(r'\blittéralement ou (?:figurativement|figurément|au sens figuré)\b', 'au propre ou au figuré', t)
    t = re.sub(r'\blittérale ou figurative\b', 'au propre ou au figuré', t)
    t = re.sub(r'\b(?:figurativement|figurément)\b', 'au figuré', t)
    t = re.sub(r'\bsinglement\b', 'individuellement', t)
    for x, y in [('accusé de réception', 'accusatif'), ('avec accusation de', 'avec accusatif de'), ('avec dative', 'avec datif'), ('adverbially', 'adverbialement'),
                 ('un compact', 'un pacte'), ('littéralement et au figuré', 'au propre et au figuré'), ('génit.', 'génitif'), ('(Iliad par Homer)', '(Homère, Iliade)'), ('(Homer)', '(Homère)')]:
        t = t.replace(x, y)
    t = re.sub(r'\n{2,}', '\n', t)
    return t[:1, :] if False else t

out = collections.defaultdict(dict); st = collections.Counter(); size = 0
for k in E:
    base, suf = k[0] + str(int(k[1:5])), k[5:]
    vs = [x for x in D.get(base, []) if not NC.search(json.dumps(x.get('lexical_reference', ''), ensure_ascii=False))]
    if suf:
        m = [x for x in vs if x['variant'].split()[0] in (k, k[0] + k[1:5] + suf)]
        vs = m or (vs[:1] if suf == 'A' else [])  # homonyme B, C… sans fiche propre : pas de définition plutôt qu'une fausse
    vs = vs[:4]
    rows = []
    for x in vs:
        d = clean(x, k[0])
        if len(d) < 3: continue
        r = 'r' if reviewed(x) else 'a'
        if any(d == y[0] for y in rows): continue
        rows.append([d, r]); st[r] += 1
    if rows:
        out[k[0] + str(int(k[1:5]) // 250)][k] = rows
os.makedirs(W + '/d', exist_ok=True)
for sh, o in out.items():
    s = json.dumps(o, ensure_ascii=False, separators=(',', ':')); size += len(s.encode())
    open(f'{W}/d/{sh}.json', 'w').write(s)
print('mots', sum(len(o) for o in out.values()), 'fiches', dict(st), 'Mo', round(size / 1e6, 2), 'fichiers', len(out))
