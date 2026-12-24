import sys
from PIL import Image,ImageDraw
g=sys.argv[1].split(',');W=240;H=180;n=8;im=Image.new('RGB',(W*n,(H+14)*((len(g)+n-1)//n)));d=ImageDraw.Draw(im)
for i,a in enumerate(g):
    try: im.paste(Image.open('/home/user/matsui1026/arcade/assets/'+a+'.jpg').resize((W,H)),(i%n*W,i//n*(H+14)))
    except Exception as e: print(a,e)
    d.text((i%n*W+3,i//n*(H+14)+H),a,fill='white')
im.save('all.png')
