# Aligne la Segond 1910 (Strong de concordance.bible) sur les mots hébreux/grecs de data/words/b
import json,re,sys,os,collections
SRC=sys.argv[1]; W=sys.argv[2]; OUT=sys.argv[3]
books=json.load(open(SRC+'/books.json'))
SECT=[(1,5),(6,17),(18,22),(23,39),(40,43),(44,44),(45,57),(58,65),(66,66)]
sec=lambda b:next(i for i,(a,z) in enumerate(SECT) if a<=b<=z)
nk=lambda s:(s[0]+str(int(re.match(r'[HG](\d+)',s).group(1)))) if re.match(r'^[HG]\d+',s) else None
def clean(x):
  x=re.sub(r'[\s,;:.!?«»"“”()\[\]¶]+',' ',x).strip(" '’-")
  return re.sub(r'\s+',' ',x)
stats=collections.defaultdict(lambda:collections.defaultdict(collections.Counter)); forms=collections.defaultdict(collections.Counter)
tot=hit=0; vmiss=0; os.makedirs(OUT+'/f',exist_ok=True)
for bi,bk in enumerate(books,1):
  sg=json.load(open(f"{SRC}/{bk['id']}.json"))
  S={}
  for v in sg:
    m=collections.defaultdict(list)
    for tk in v['tokens']:
      for s in tk['strong']:
        k=nk(s)
        if k: m[k].append(clean(tk['text']))
    S[(v['chapter'],v['verse'])]=m
  wb=json.load(open(f"{W}/b/{bi}.json")); out={}
  keys_by_ch=collections.defaultdict(list)
  for (c,v) in S: keys_by_ch[c].append(v)
  for ref,ws in wb.items():
    if ref.startswith('_'): continue
    c,v=map(int,ref.split('.'))
    want=collections.Counter(nk(w[3]) for w in ws if nk(w[3]))
    def score(key):
      m=S.get(key); 
      if not m: return 0
      return sum(min(n,len(m.get(k,[]))) for k,n in want.items())
    cands=[(c,v)]+[(c,v+d) for d in (1,-1,2,-2)]+[(c+1,x) for x in range(1,4)]+[(c-1,x) for x in sorted(keys_by_ch.get(c-1,[]))[-3:]]
    best=max(cands,key=lambda k:(score(k),k==(c,v)))
    if score(best) < 0.5*sum(want.values()):
      allb=max(S,key=score)
      if score(allb)>score(best): best=allb
    if best!=(c,v): vmiss+=1
    m=S.get(best,{}); used=collections.Counter(); arr=[]
    for w in ws:
      k=nk(w[3]); fr=''
      if k and m.get(k):
        lst=m[k]; i=used[k]; used[k]+=1
        fr=lst[i] if i<len(lst) else ''
      if k: tot+=1; hit+=bool(fr)
      arr.append(fr)
      if fr:
        stats[w[3]][sec(bi)][fr.lower()]+=1; forms[fr.lower()][fr]+=1
    while arr and arr[-1]=='': arr.pop()
    out[ref]=arr
  json.dump(out,open(f"{OUT}/f/{bi}.json",'w'),ensure_ascii=False,separators=(',',':'))
print('mots',tot,'avec français',hit,round(100*hit/tot,1),'% ; versets décalés',vmiss)
disp=lambda l:forms[l].most_common(1)[0][0]
shards=collections.defaultdict(dict)
for key,secs in stats.items():
  t=collections.Counter()
  for c in secs.values(): t.update(c)
  e={'t':[[disp(w),n] for w,n in t.most_common(8)],'s':{str(i):[[disp(w),n] for w,n in c.most_common(3)] for i,c in sorted(secs.items())}}
  shards[f"{key[0]}{int(key[1:5])//250}"][key]=e
os.makedirs(OUT+'/t',exist_ok=True)
for s,d in shards.items(): json.dump(d,open(f"{OUT}/t/{s}.json",'w'),ensure_ascii=False,separators=(',',':'))
print('fiches',len(stats),'tranches',len(shards))
# Sens français courts (3 traductions les plus fréquentes de la Segond) pour les listes et la recherche
def base(w): w=w.lower(); return re.sub(r'(s|x)$','',w)
for L in 'HG':
  g={}
  for key,secs in stats.items():
    if key[0]!=L: continue
    t=collections.Counter()
    for c in secs.values(): t.update(c)
    seen=[];out=[]
    for w,n in t.most_common(10):
      if base(w) in seen: continue
      seen.append(base(w)); out.append(disp(w))
      if len(out)==3: break
    g[key]=', '.join(out)
  json.dump(g,open(f"{OUT}/fr-{L}.json",'w'),ensure_ascii=False,separators=(',',':'))
  print(L,len(g),os.path.getsize(f"{OUT}/fr-{L}.json"))
