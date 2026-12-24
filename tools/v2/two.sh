python3 - "$@" <<'P'
import sys
from PIL import Image
L=[Image.open(f if '.' in f else 's_'+f+'.png').convert('RGB') for f in sys.argv[1:]]
W=Image.new('RGB',(max(i.width for i in L),sum(i.height for i in L)));y=0
for i in L: W.paste(i,(0,y));y+=i.height
if W.width>2150: W=W.resize((2150,int(W.height*2150/W.width)))
W.save('two.png')
P
