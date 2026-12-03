# Concordance française (v0.9.3) : pour chaque mot, le mot de la Segond de chacun de ses versets (même ordre que les occurrences)
# Usage : python3 data/words-conc-build.py data/words data/words/c
import json,sys,os,collections,glob
W=sys.argv[1]; OUT=sys.argv[2]
def dec(s):
  p=0;o=[]
  for x in s.split('.'):
    if x: p+=int(x,16); o.append(p)
  return o
E={}
for f in glob.glob(W+'/e/*.json'): E.update(json.load(open(f)))
per=collections.defaultdict(dict)  # key -> vid -> first french
for b in range(1,67):
  wb=json.load(open(f'{W}/b/{b}.json')); fb=json.load(open(f'{W}/f/{b}.json'))
  for ref,ws in wb.items():
    if ref[0]=='_':continue
    c,v=map(int,ref.split('.')); vid=b*1000000+c*1000+v; fr=fb.get(ref,[])
    for i,w in enumerate(ws):
      k=w[3]
      if not k: continue
      d=per[k]
      x=fr[i] if i<len(fr) else ''
      if vid not in d or (not d[vid] and x): d[vid]=x
shards=collections.defaultdict(dict); mism=0
for k,e in E.items():
  occ=dec(e['o']); d=per.get(k,{})
  if set(occ)!=set(d): mism+=1
  forms=[];idx={};s=[]
  cnt=collections.Counter(d.get(v,'').lower() for v in occ if d.get(v,''))
  disp={}
  for v in occ:
    x=d.get(v,'')
    if x: disp.setdefault(x.lower(),collections.Counter())[x]+=1
  order=[w for w,_ in cnt.most_common()]
  for w in order: idx[w]=len(forms); forms.append(disp[w].most_common(1)[0][0])
  def enc(n): 
    a='0123456789abcdefghijklmnopqrstuvwxyz'; return a[n] if n<36 else None
  codes=[]
  for v in occ:
    x=d.get(v,'').lower()
    codes.append(idx[x] if x else -1)
  # liste des formes limitée à 35 (au-delà : « autre »), -1 = sans mot
  big=len(forms)>35
  forms=forms[:35]
  st=''.join('.' if c<0 else (enc(c) if c<35 else 'z') for c in codes)
  if not forms: continue
  shards[f"{k[0]}{int(k[1:5])//250}"][k]={'w':forms,'c':st}
os.makedirs(OUT+'/c',exist_ok=True)
tot=0
for s,d in shards.items():
  p=f"{OUT}/c/{s}.json"; json.dump(d,open(p,'w'),ensure_ascii=False,separators=(',',':')); tot+=os.path.getsize(p)
print('écarts occurrences',mism,'tranches',len(shards),'octets',tot)
