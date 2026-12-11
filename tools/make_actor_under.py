import json,sys,os,numpy as np,cv2
from PIL import Image
os.chdir(sys.argv[1])
for n in (sys.argv[2:] or ['zhuma','dawa','gong']):
    r=json.load(open(f'{n}/rig.json'))
    a=np.array(Image.open(f'{n}/full.png'))[:,:,3].astype(np.uint8)
    for p in r['parts'].values(): a=np.maximum(a,np.array(Image.open(f"{n}/{p['file']}"))[:,:,3])
    m=(a>10).astype(np.uint8)*255
    # 风筝线由程序画：补底要盖住原画里那根线（手 → 风筝）
    if 'stringHand' in r and 'stringKite' in r:
        cv2.line(m,tuple(map(int,r['stringHand'])),tuple(map(int,r['stringKite'])),255,14)
    m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(57,57)))
    m=cv2.GaussianBlur(m,(0,0),9)
    bg=np.array(Image.open(f'{n}/bg.jpg').convert('RGB'))
    out=np.dstack([bg,m]); Image.fromarray(out).save(f'{n}/under.png',optimize=True)
    print(n,out.shape,os.path.getsize(f'{n}/under.png'))
