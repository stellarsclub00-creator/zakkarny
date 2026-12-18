import numpy as np,sys,json,base64
rng=np.random.default_rng(1)
def load(p):
    X=np.fromfile(p+'.X',dtype=np.float32).reshape(-1,400);F=np.fromfile(p+'.F',dtype=np.float32).reshape(-1,4);Y=np.fromfile(p+'.Y',dtype=np.uint8)
    return X,F,Y
X,F,Y=load('/tmp/ds_train');Xt,Ft,Yt=load('/tmp/ds_test')
print('train',X.shape,'test',Xt.shape,np.bincount(Y))
def feats(X,F):
    F=np.clip(F,-3,3)
    return np.hstack([X,F*np.array([1,1,2,5],dtype=np.float32)])
def shift(X):
    Z=X.reshape(-1,20,20).copy();n=len(Z)
    dx=rng.integers(-1,2,n);dy=rng.integers(-1,2,n)
    for i in range(n):
        Z[i]=np.roll(np.roll(Z[i],dy[i],0),dx[i],1)
    return Z.reshape(-1,400)
A=feats(X,F);At=feats(Xt,Ft)
D=A.shape[1];Hn=256
W1=rng.normal(0,np.sqrt(2/D),(D,Hn)).astype(np.float32);b1=np.zeros(Hn,np.float32)
W2=rng.normal(0,np.sqrt(2/Hn),(Hn,10)).astype(np.float32);b2=np.zeros(10,np.float32)
P=[W1,b1,W2,b2];M=[np.zeros_like(p) for p in P];V=[np.zeros_like(p) for p in P]
def fwd(A,train=False):
    h=A@W1+b1;h=np.maximum(h,0)
    if train:
        mask=(rng.random(h.shape)>.2)/.8;h=h*mask
    z=h@W2+b2;z-=z.max(1,keepdims=True);e=np.exp(z);p=e/e.sum(1,keepdims=True);return h,p
lr=1e-3;t=0;bs=128
for ep in range(25):
    idx=rng.permutation(len(A))
    if ep%2==0: As=feats(shift(X),F)
    for i in range(0,len(idx),bs):
        j=idx[i:i+bs];a=As[j];y=Y[j]
        # noise aug
        a=a.copy();a[:,:400]=np.clip(a[:,:400]+rng.normal(0,.08,a[:,:400].shape).astype(np.float32),0,1)
        h,p=fwd(a,True);g=p.copy();g[np.arange(len(y)),y]-=1;g/=len(y)
        gW2=h.T@g+1e-4*W2;gb2=g.sum(0);gh=g@W2.T;gh[h<=0]=0;gW1=a.T@gh+1e-4*W1;gb1=gh.sum(0)
        t+=1
        for k,(p_,g_) in enumerate(zip(P,[gW1,gb1,gW2,gb2])):
            M[k]=.9*M[k]+.1*g_;V[k]=.999*V[k]+.001*g_*g_
            p_-=lr*(M[k]/(1-.9**t))/(np.sqrt(V[k]/(1-.999**t))+1e-8)
    if ep==15: lr=3e-4
    if ep==21: lr=1e-4
    _,pt=fwd(At);acc=(pt.argmax(1)==Yt).mean();_,ptr=fwd(A[:20000]);acct=(ptr.argmax(1)==Y[:20000]).mean()
    print(ep,'train',round(acct,4),'heldout-fonts',round(acc,4),flush=True)
_,pt=fwd(At);pr=pt.argmax(1)
cm=np.zeros((10,10),int)
for a,b in zip(Yt,pr):cm[a,b]+=1
print(cm)
# export int8 quantized
def q(w):
    s=float(np.abs(w).max()/127) or 1.0;return {'s':s,'d':base64.b64encode(np.clip(np.round(w/s),-127,127).astype(np.int8).tobytes()).decode(),'shape':list(w.shape)}
json.dump({'in':D,'h':Hn,'W1':q(W1),'b1':b1.tolist(),'W2':q(W2),'b2':b2.tolist()},open('/tmp/digits.json','w'))
np.savez('/tmp/digits_fp.npz',W1=W1,b1=b1,W2=W2,b2=b2)
print('saved')
