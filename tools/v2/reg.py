# 新作を登録し、本数の表示をそろえる。NEW の行を足して実行すればよい（何度でも可）。THIN は間引くゲーム
import re,os,sys
HERE=os.path.dirname(os.path.abspath(sys.argv[0]))
os.chdir('/home/user/matsui1026/arcade')
# id: (分類, 種類 s=ひとり / n=ひとり+得点勝負 / v=対戦 / c=協力, 最大人数, 名前, ジャンル, ひとこと, 単位, 色, 曲, 暗い画面)
NEW={
'dimple':('sports','n',8,'Dimple','3D ミニゴルフ','坂と池と風車をこえて、空の島をまわる。','点','34b36b ff7a4d','calm',0),
'tenpin':('sports','n',8,'Tenpin','3D ボウリング','転がる球を、指で曲げてストライク。','点','8a3dff ff4fa8','night',1),
'swish':('sports','n',8,'Swish','3D シュート','きれいに決めて、連続の倍率をのばす。','点','ff7a2c 3a7bd0','race',0),
'tilt':('action','n',8,'Tilt','3D ピンボール','的をそろえて、光の盤に 3 球を放つ。','点','ff5fd0 5b7cff','night',1),
'gravel':('vehicle','s',0,'Gravel','土の道のラリー','昨日の自分の影と競う、土の道の 1 分。','星','2f6bff e08a3c','race',0),
'haul':('vehicle','s',0,'Haul','荷運びトラック','跳ねる木箱を落とさず、山のむこうへ。','星','ff6a2c 3fa85a','calm',0),
'shaft':('vehicle','n',8,'Shaft','トロッコ下り','利きのあまいブレーキで、暗い坑道を下る。','点','e08a2c 5fd8e0','brave',1),
'junction':('puzzle','s',0,'Junction','鉄道の分岐','分岐を切り替え、列車を同じ色の駅へ。','星','ff7a1f 2f8bff','calm',0),
}
exec(open(HERE+'/reg_list.py').read())
THIN=globals().get('THIN',[])
s=open('index.html').read();k=open('shared/kit.js').read();r=open('README.md').read()
cats=set(re.findall(r"cat:'(\w+)'",s))
old=[x for x in re.findall(r"\{id:'(\w+)'",s) if x not in NEW]
#old='flux soar carve wake rotor tumble shade quarry sweep charge wings beacon onslaught colossus abyss pinfall sluice silho dimple tenpin swish tilt gravel haul shaft junction rack treads rampart galley medley gulp riposte ascend decoy gallop'.split()
for o in old: s=re.sub(r"(\{id:'%s',.*?)isNew:1,"%o,r"\1",s,1)
for i,(cat,kind,mx,name,genre,tag,unit,acc,mood,dark) in NEW.items():
    if i in old and i not in RE or not os.path.exists('games/'+i+'.html'):continue
    assert cat in cats,(cat,cats)
    f={'s':"img:1,",'n':"img:1,mp:3,max:%d,"%mx,'v':"d3:1,max:%d,mp:2,"%mx,'c':"d3:1,max:%d,mp:2,co:1,"%mx}[kind]
    e="{id:'%s',cat:'%s',%s%sname:'%s',genre:'%s',tag:'%s',unit:'%s'}"%(i,cat,f,'' if i in RE else 'isNew:1,',name,genre,tag,unit)
    if "{id:'%s',"%i in s: s=re.sub(r"\{id:'%s',.*?\}(?=,?\n(?: \{id:'|\];))"%i,lambda m:e,s,1,flags=re.S)
    else:
        a=s.index('const G=[');b=s.index('\n];',a);s=s[:b].rstrip().rstrip(',')+',\n '+e+s[b:]
    k=re.sub(r"([{,])%s:'[^']*',"%i,r"\1",k,1)
    if not re.search(r"[{,]%s:'"%i,k): k=k.replace("const ACC={","const ACC={%s:'%s',"%(i,acc),1)
    m=re.search(r"const STAGE=\[.*?\]",k)[0]
    if not dark:k=k.replace(m,re.sub(r"'%s',?"%i,"",m),1)
    if dark and "'%s'"%i not in re.search(r"const STAGE=\[.*?\]",k)[0]: k=k.replace("const STAGE=[","const STAGE=['%s',"%i,1)
    m=re.search(r"const MU=\{.*?\};",k,re.S)[0];m2=re.sub(r"(?<=[ '])%s( |(?='))"%i,"",m).replace(" '","'");k=k.replace(m,m2,1);m=m2
    if mood!='play' and not re.search(r"[ ']%s[ ']"%i,m): k=k.replace(m,m.replace(mood+":'",mood+":'"+i+' ',1),1)
for i in THIN:
    s=re.sub(r"\n \{id:'%s',.*?(?=\n \{id:'|\n\];)"%i,"",s,1,flags=re.S)
    k=re.sub(r"([{,])%s:'[^']*',"%i,r"\1",k,1)
    m=re.search(r"const MU=\{.*?\};",k,re.S)[0];k=k.replace(m,re.sub(r"(?<=[ '])%s( |(?='))"%i,"",m).replace(" '","'"),1)
    m=re.search(r"const STAGE=\[.*?\]",k)[0];k=k.replace(m,re.sub(r"'%s',?"%i,"",m),1)
    for p in('games/%s.html'%i,'assets/%s.jpg'%i):
        if os.path.exists(p):os.remove(p)
a=s.index('const G=[');b=s.index('\n];',a);g=re.sub(r",\s*$","",s[a:b]);s=s[:a]+g+s[b:]
L=re.findall(r"\n? ?\{id:'(\w+)',(.*)",g);n=len(L);files=[f[:-5] for f in os.listdir('games') if f.endswith('.html')]
print(set(files)^set(x[0] for x in L));assert sorted(files)==sorted(x[0] for x in L),set(files)^set(x[0] for x in L)
d3=sum('d3:1' in x[1] for x in L);m={q:sum('mp:%d'%q in x[1] for x in L) for q in(1,2,3)}
N=[x for x in L if 'isNew:1' in x[1]];co=sum('co:1' in x[1] for x in N);vs=sum('d3:1' in x[1] for x in N)-co;so=len(N)-co-vs
s=re.sub(r'ミニゲーム \d+ 本','ミニゲーム %d 本'%n,s);s=re.sub(r'新着の \d+ 本','新着の %d 本'%len(N),s)
s=re.sub(r'ひとり用 \d+ 本(、対戦 \d+ 本)?(、協力 \d+ 本)?','ひとり用 %d 本'%so+('、対戦 %d 本'%vs if vs else '')+('、協力 %d 本'%co if co else ''),s)
s=re.sub(r'同時に動く \d+ 本','同時に動く %d 本'%d3,s)
r=re.sub(r'ミニゲーム \d+ 本','ミニゲーム %d 本'%n,r);r=re.sub(r'アリーナの \d+ 本','アリーナの %d 本'%d3,r)
r=re.sub(r'同時対戦（\d+ 本','同時対戦（%d 本'%m[2],r);r=re.sub(r'スコア勝負（\d+ 本','スコア勝負（%d 本'%m[3],r)
open('index.html','w').write(s);open('shared/kit.js','w').write(k);open('README.md','w').write(r)
print(n,'games','new',len(N),so,vs,co,'d3',d3,'mp',m)
