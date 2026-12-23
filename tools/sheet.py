import sys,glob
from PIL import Image
L=sys.argv[2:];w=Image.new('RGB',(280*min(7,len(L)),600*((len(L)+6)//7)))
for k,i in enumerate(L): w.paste(Image.open(i).convert('RGB').resize((280,600)),(k%7*280,k//7*600))
w.save(sys.argv[1])
