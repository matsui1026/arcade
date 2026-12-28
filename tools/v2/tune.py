import re,sys
p='shared/court.js';s=open(p).read()
def sub(a,b):
    global s
    n=len(re.findall(a,s));assert n==1,(n,a);s=re.sub(a,lambda m:b,s)
hw,base,vv0,vv1,aim=sys.argv[1:6]
sub(r"HW=S=>\[[^\]]*\]\[S\.lv\]\|\|\.34","HW=S=>[%s][S.lv]||.34"%hw)
sub(r"p\.er=rnd\(\)\*.*?;p\.vv=","p.er=rnd()*[%s][lv]*((S.wk?[.42,.2,.05]:[.5,.45,.42])[lv]+Math.max(0,T.v0-7)*.16+Math.min(1.2,Math.abs(S.lx-p.rx))*.26*(S.wk?.6:1)+S.rally*.012);const ez1=S.wk&&S.rally>1?1:0;p.vv="%base)
sub(r":\[[\d., ]*\]\[lv\]\+rd\(\)\*\[[\d., ]*\]\[lv\](\+ez1\*\[[^\]]*\]\[lv\])?;p\.aim=\(Q\.x>0\?-1:1\)\*\(\.2\+rd\(\)\*\.8\)\*\[[^\]]*\]\[lv\]",":[%s][lv]+rd()*[%s][lv]+ez1*[0,2.4,4][lv];p.aim=(Q.x>0?-1:1)*(.2+rd()*.8)*[%s][lv]"%(vv0,vv1,aim))
open(p,'w').write(s)
