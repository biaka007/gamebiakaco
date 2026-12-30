# Convierte los sprites en atlas + mapa de relieve (normal XY + altura) y mide el alcance real de cada golpe
import re,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT='/home/claude/'
s=open(ROOT+'src/index.html',encoding='utf8').read()
fr=re.findall(r'\["data:image/webp;base64,[A-Za-z0-9+/=]+", ?([\d.]+), ?([\d.]+)\]',s)
assert len(fr)==200,len(fr)
U=150.
def clean(im,f):
    a=np.array(im).astype(float); H,W=a.shape[:2]
    rgb=a[...,:3]; m=(rgb.min(-1)>236)&(a[...,3]>120)
    lab,n=nd.label(m)
    for k in range(1,n+1):
        r=lab==k; c=r.sum()
        if c<45: continue
        ys=np.where(r)[0]
        if f<16 and ys.mean()<H*.30 and c<150: continue
        # crece hacia el borde claro
        g=nd.binary_dilation(r,iterations=2)&(rgb.min(-1)>150)
        a[...,3][g|r]=0
    al=nd.gaussian_filter(a[...,3],.45); a[...,3]=np.where(a[...,3]>0,np.minimum(a[...,3],al+10),0)
    return a
def relief(a):
    al=a[...,3]/255.; H,W=al.shape; p=6
    al=np.pad(al,p); lum=np.pad((a[...,:3]@[.3,.59,.11])/255.,p)
    mask=al>.5
    ink=np.clip((.30-lum)/.2,0,1)*mask
    ink=nd.gaussian_filter(ink,.6)
    def solve(ab,it):
        h=np.zeros_like(al)
        # multirresolución simple
        for sc in(8,4,2,1):
            m=mask[::sc,::sc]; b=ab[::sc,::sc]; 
            h=np.array(Image.fromarray(h.astype(np.float32)).resize(m.shape[::-1],Image.BILINEAR)); 
            for _ in range(it):
                q=(np.roll(h,1,0)+np.roll(h,-1,0)+np.roll(h,1,1)+np.roll(h,-1,1))/4
                h=np.where(m,(q+sc*sc*.25)/(1+b*sc),0)
        return np.sqrt(np.maximum(h,0))
    g=solve(np.zeros_like(al),160); l=solve(ink*.5,120)
    h=g*.55+l*.75
    h=nd.gaussian_filter(h,1.3)*mask
    det=(lum-nd.gaussian_filter(lum,3))*mask
    hh=h+nd.gaussian_filter(det,.7)*7
    gy,gx=np.gradient(hh); k=.95
    n=np.stack([-gx*k,gy*k,np.ones_like(hh)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    out=np.stack([n[...,0]*.5+.5,n[...,1]*.5+.5,np.clip(h/42,0,1)],-1)
    return (out[p:-p,p:-p]*255).astype(np.uint8)
meta=[]
for c in range(10):
    ims=[];F=[]
    for f in range(20):
        im=Image.open(ROOT+'assets/%03d.webp'%(6+c*20+f)).convert('RGBA'); a=clean(im,f)
        ims.append((a,relief(a)))
    order=sorted(range(20),key=lambda i:-ims[i][0].shape[0]); W=1536;x=y=rh=0;pos={};pad=4
    for i in order:
        h,w=ims[i][0].shape[:2]
        if x+w+pad>W: x=0;y+=rh;rh=0
        pos[i]=(x+2,y+2); x+=w+pad; rh=max(rh,h+pad)
    H=(y+rh+3)//4*4
    A=np.zeros((H,W,4),np.uint8);N=np.zeros((H,W,3),np.uint8);N[...,:2]=128
    for i in range(20):
        a,n=ims[i];h,w=a.shape[:2];px,py=pos[i]
        A[py:py+h,px:px+w]=np.clip(a,0,255).astype(np.uint8);N[py:py+h,px:px+w]=n
        ax,sc=map(float,fr[c*20+i]); al=a[...,3]>110
        cols=np.where(al.any(0))[0]; r=cols.max(); band=al[:,max(0,r-10):r+1]; ty=np.where(band.any(1))[0].mean()
        top=np.where(al.any(1))[0].min()
        F.append([px,py,w,h,round(ax,1),round(sc/U,6),round((r-ax)*sc/U,3),round((h-ty)*sc/U,3),round((h-top)*sc/U,3)])
    # rellena RGB bajo alfa 0 con color vecino para evitar halos
    m=A[...,3]>8; idx=nd.distance_transform_edt(~m,return_distances=False,return_indices=True)
    rgb=A[...,:3][idx[0],idx[1]]; near=nd.binary_dilation(m,iterations=4); A[...,:3]=np.where(near[...,None],rgb,0)
    Image.fromarray(A).save(ROOT+'game/assets/fighters/f%d.webp'%c,quality=90,alpha_quality=95,exact=True,method=6)
    Image.fromarray(N).resize((W//2,H//2),Image.LANCZOS).save(ROOT+'game/assets/fighters/n%d.webp'%c,quality=88,method=6)
    meta.append({'w':W,'h':H,'f':F}); print(c,W,H,F[0],F[9])
open(ROOT+'game/src/frames.js','w').write('// Generado por tools/prep.py: [x,y,ancho,alto,ancla,escala, alcanceX,alcanceY,altura] por pose\nexport const FRAMES='+json.dumps(meta,separators=(',',':'))+';\n')
