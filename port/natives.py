"""Recover script-native names from {char* "ass_X", fn} tables in main.dol -> names.tsv"""
import struct,re,collections,sys
d=open(sys.argv[1],'rb').read(); w=struct.unpack('>64I',d[:256])
secs=[(w[i],w[18+i],w[36+i],i<7) for i in range(18) if w[36+i]]
T=[(v,v+s) for o,v,s,t in secs if t]; S={}
for o,v,s,t in secs:
  if not t:
    for m in re.finditer(rb'ass?_?[A-Za-z0-9_]+\0',d[o:o+s]):
      if m.group().startswith(b'ass'): S[v+m.start()]=re.sub('^ass_?','',m.group()[:-1].decode())
P=collections.defaultdict(set)
for o,v,s,t in secs:
  if not t:
    for k in range(0,s-7,4):
      n,f=struct.unpack_from('>II',d,o+k)
      if n in S and any(a<=f<b for a,b in T): P[f].add(S[n])
good={f:min(n) for f,n in P.items() if len(n)==1}
with open(sys.argv[2],'w') as h:
  h.write('addr\tname\n')
  for f in sorted(good): h.write('%08x\tstrat_%s\n'%(f,good[f]))
print('%d script functions named' % len(good))
