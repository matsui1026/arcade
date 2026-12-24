import sys,os,json,re
R='/home/user/matsui1026/arcade/';HERE=os.path.dirname(os.path.abspath(sys.argv[0]))+'/'
back='<button class="back" id="back" aria-label="Arcade に戻る"><svg viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10l8 8"/></svg></button>'
Ps='<button class="icon" id="pause" aria-label="一時停止"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg></button>'
Mn='<button class="icon" id="menuBtn" aria-label="メニュー"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg></button>'
for i in sys.argv[1:]:
    src=open(HERE+'src/'+i+'.js').read();m=re.match(r'/\*(\{.*?\})\*/\n',src,re.S);o=json.loads(m[1]);src=src[m.end():];v=o.get('v')
    css='.board .chip{background:rgba(255,255,255,.14);color:#fff}\n.ctl.big{height:72px;font-size:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}.ctl small{font-size:11px;font-weight:600;opacity:.75}.ctl small:empty{display:none}.hint{bottom:46px}.ctl:disabled{opacity:.5}\n.stats .stat b i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:1px}\n.vsB{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px}.vsB .ctl{touch-action:none}\n'+o.get('css','')
    if not v:
        stats='<div class="stats">'+''.join(f'<div class="stat"><b id="s{k}">0</b><span>{x}</span></div>' for k,x in enumerate(o['s']))+'</div>'
        c=o.get('c',[]);tail='<div class="hint" id="hint"></div></div>'+('\n  <div class="controls" id="controls">'+''.join(f'<button class="ctl big" id="b_{a}" data-act="{a}">{t}<small>{s}</small></button>' for a,t,s in c)+'</div>' if c else '')
    else: stats='<div class="stats" id="stats"></div>';tail='</div>\n  <div class="controls" id="controls"></div>'
    Lb=o.get('libs',['human','arena']);Lb=[y for x in Lb for y in (['body','human'] if x=='human' else [x]) if x!='body']
    libs=''.join(f'<script src="../shared/{l}.js"></script>\n' for l in ['kit','net','vendor/three.min','stage3d']+Lb+([] if 'versus' in o.get('libs',[]) else ['versus' if v else 'world']))
    open(R+'games/'+i+'.html','w').write(f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>{o["n"]}</title>
<meta name="description" content="{o["d"]}">
<link rel="stylesheet" href="../shared/apple.css">
<style>
{css}</style>
</head>
<body>
<div class="app">
  {back}
  <header>
    <div><div class="eyebrow">{o["g"]}</div><h1>{o["n"]}</h1></div>
    <div class="actions">{Mn if v else Ps}</div>
  </header>
  {stats}
  <div class="board" id="board" aria-label="{o["n"]} の画面"><canvas id="cv"></canvas>{tail}
</div>
{libs}<script>
{{
{src}}}
</script>
</body>
</html>
''')
