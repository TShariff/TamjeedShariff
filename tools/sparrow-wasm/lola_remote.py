import requests, io, tifffile, numpy as np
from concurrent.futures import ThreadPoolExecutor
class RangeFile(io.RawIOBase):
    def __init__(s,url):
        s.url=url; s.pos=0
        import time
        for k in range(12):
            r=requests.get(url,headers={'Range':'bytes=0-0'})
            if r.status_code==206: s.size=int(r.headers['Content-Range'].split('/')[1]); break
            time.sleep(5+5*k)
        else: raise RuntimeError('no size')
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.pos
    def seek(s,o,w=0):
        s.pos = o if w==0 else s.pos+o if w==1 else s.size+o; return s.pos
    def read(s,n=-1):
        if n<0: n=s.size-s.pos
        n=min(n,s.size-s.pos)
        if n<=0: return b''
        import time
        for k in range(12):
            r=requests.get(s.url,headers={'Range':f'bytes={s.pos}-{s.pos+n-1}'})
            if r.status_code==206: break
            time.sleep(5+5*k)
        else: raise RuntimeError('read failed')
        s.pos+=n; return r.content
    def readinto(s,b):
        d=s.read(len(b)); b[:len(d)]=d; return len(d)
import threading, time as _t
_lock=threading.Lock(); _last=[0.0]
def _throttle(gap=0.6):
    with _lock:
        now=_t.time(); w=_last[0]+gap-now
        if w>0: _t.sleep(w)
        _last[0]=_t.time()
class Remote:
    def __init__(s,url):
        s.url=url; s.t=tifffile.TiffFile(RangeFile(url)); s.p=s.t.pages[0]
        s.W=s.p.imagewidth; s.H=s.p.imagelength; s.tw=s.p.tilewidth; s.th=s.p.tilelength
        s.nx=(s.W+s.tw-1)//s.tw; s.ny=(s.H+s.th-1)//s.th
        s.dtype=s.p.dtype
        s.sess=requests.Session()
    def tile(s,tx,ty):
        i=ty*s.nx+tx; off=s.p.dataoffsets[i]; n=s.p.databytecounts[i]
        import time
        for k in range(10):
            _throttle()
            try:
                r=s.sess.get(s.url,headers={'Range':f'bytes={off}-{off+n-1}'},timeout=90)
                if r.status_code in (403,429,503): time.sleep(5+5*k); continue
                r.raise_for_status(); break
            except requests.RequestException as e: time.sleep(3)
        else: raise RuntimeError('tile failed')
        seg=s.p.decode(r.content,i)[0]
        return np.squeeze(seg)
    def crop(s,x0,y0,w,h,workers=1):
        out=np.full((h,w),np.nan if s.dtype.kind=='f' else 0,dtype=s.dtype)
        tx0,tx1=x0//s.tw,(x0+w-1)//s.tw; ty0,ty1=y0//s.th,(y0+h-1)//s.th
        jobs=[(tx,ty) for ty in range(ty0,ty1+1) for tx in range(tx0,tx1+1)]
        def f(j):
            tx,ty=j; return j,s.tile(tx,ty)
        with ThreadPoolExecutor(workers) as ex:
            for (tx,ty),a in ex.map(f,jobs):
                X=tx*s.tw; Y=ty*s.th
                a=a[:min(s.th,s.H-Y),:min(s.tw,s.W-X)]
                sx0=max(x0,X); sy0=max(y0,Y); sx1=min(x0+w,X+a.shape[1]); sy1=min(y0+h,Y+a.shape[0])
                out[sy0-y0:sy1-y0, sx0-x0:sx1-x0]=a[sy0-Y:sy1-Y, sx0-X:sx1-X]
        return out
    def thumb(s,stride_tiles=8,workers=1):
        jobs=[(tx,ty) for ty in range(0,s.ny,stride_tiles) for tx in range(0,s.nx,stride_tiles)]
        def f(j): return j,s.tile(*j)
        nxs=len(range(0,s.nx,stride_tiles)); nys=len(range(0,s.ny,stride_tiles))
        out=np.full((nys*32,nxs*32),np.nan,dtype=np.float32)
        with ThreadPoolExecutor(workers) as ex:
            for (tx,ty),a in ex.map(f,jobs):
                print(tx,ty,flush=True) if tx==0 else None
                small=a[:256,:256].reshape(32,8,32,8).mean(axis=(1,3)) if a.shape==(256,256) else np.full((32,32),np.nan)
                out[(ty//stride_tiles)*32:(ty//stride_tiles+1)*32,(tx//stride_tiles)*32:(tx//stride_tiles+1)*32]=small
        return out
