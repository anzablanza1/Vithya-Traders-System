# R105 — By product (and every word search): "3040" means 30*40 next to each other, not "30 … later 40"
import sys
F=sys.argv[1];s=open(F,encoding='utf-8').read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count: sys.exit('R105 anchor x%d: %r'%(n,old[:90]))
    s=s.replace(old,new)
rep("function sWords(s){return String(s||'').toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean);}",
"""function sWords(s){const raw=String(s||'').toLowerCase();const W=raw.split(/[^a-z0-9.]+/).filter(Boolean);
  // [V1.1.12 R105] sizes: 30*40*31 also gives the words 3040, 4031, 304031 (neighbouring parts only),
  // so "3040" finds 30*40 sizes and NOT 30*39*40 or 17*28*30(40*5)
  const J=new Set();const re=/\\d+(?:\\.\\d+)?(?:\\s*[*x×\\-]\\s*\\d+(?:\\.\\d+)?)+/g;let m;
  while((m=re.exec(raw))){const parts=m[0].split(/\\s*[*x×\\-]\\s*/);
    for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length&&j<i+4;j++){const w=parts.slice(i,j+1).join('');if(!J.has(w)){J.add(w);W.push(w);}}}
  W.joined=J;return W;}""")
rep("""      if(wi<0&&/^[0-9.]{3,}$/.test(t))for(let i=0;i<W.length;i++){if(!used[i]&&W[i].includes(t)){wi=i;break;}} // number inside a code
      if(wi<0){const ch=sChain(t,W,used);if(ch){ch.forEach(i=>used[i]=true);return true;}}   // [R36] "r3h" → R3 H2, "brf10npp" → BRF 10N … PP
      if(wi<0)return c.indexOf(sRev(t))>=0;""",
"""      const num=/^[0-9.]+$/.test(t);
      if(wi<0&&num&&t.length>=3)for(let i=0;i<W.length;i++){if(!used[i]&&!(W.joined&&W.joined.has(W[i]))&&/[a-z]/.test(W[i])&&W[i].includes(t)){wi=i;break;}} // number inside a code (SLV304031S) — [R105] not inside a size
      if(wi<0&&!num){const ch=sChain(t,W,used);if(ch){ch.forEach(i=>used[i]=true);return true;}}   // [R36] "r3h" → R3 H2, "brf10npp" → BRF 10N … PP — [R105] never for numbers
      if(wi<0)return num?false:c.indexOf(sRev(t))>=0;""")
open(F,'w',encoding='utf-8').write(s);print('R105 ok')
s=open(F,encoding='utf-8').read()
rep("""function sTokens(q){return String(q||'').toLowerCase().trim().split(/[\\s]+/).filter(Boolean)
  .flatMap(t=>t.split(/[*x×\\-]/))              // 10*10 / 11-43 → two tokens (dimension separators)""",
"""function sTokens(q){return String(q||'').toLowerCase().trim()
  .replace(/\\d+(?:\\.\\d+)?(?:\\s*[*x×\\-]\\s*\\d+(?:\\.\\d+)?)+/g,m=>m.split(/\\s*[*x×\\-]\\s*/).join(''))   // [V1.1.12 R105] a typed size 30*40 = parts next to each other ("3040")
  .split(/[\\s]+/).filter(Boolean)
  .flatMap(t=>t.split(/[*x×\\-]/))              // leftover separators""")
rep("  const softMode=!!dim&&toks.length>dimToks.length;","  const softMode=!!dim&&toks.length>1;   // [R105] the size is one token now")
open(F,'w',encoding='utf-8').write(s);print('R105b ok')
