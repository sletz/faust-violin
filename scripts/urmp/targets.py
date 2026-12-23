# What the players of the URMP data set do, on the notes of our scores: the time of each note, the pitch of the finger (cents), the loudness and the
# brightness (dB) 100 times per second. Contrapunctus I follows the four of no. 32, a string quartet. The Air (no. 07, for trumpet and trombone,
# played with its repeats) gives its time and its dynamics, and the left hands come from the string players of nos. 19, 32 and 38.
#   python3 scripts/urmp/targets.py URMP WORK    URMP: the folders of the data set; WORK/scores.json from scores.mjs; writes WORK/targets.json
# The data set: B. Li, X. Liu, K. Dinesh, Z. Duan, G. Sharma, "Creating a multitrack classical music performance dataset for multimodal music
# analysis", IEEE Trans. Multimedia, 2019; CC0, doi:10.5061/dryad.ng3r749. Needs numpy and scipy.
import glob, json, os, sys
import numpy as np
from scipy.ndimage import gaussian_filter1d as G

URMP, WORK = sys.argv[1:3]
O = json.load(open(os.path.join(WORK, 'scores.json')))
def wav(p):
    b=open(p,'rb').read(); i=b.index(b'data')+8; a=np.frombuffer(b[i:i+(len(b)-i)//3*3],np.uint8).reshape(-1,3).astype(np.int32)
    v=a[:,0]|a[:,1]<<8|a[:,2]<<16; return np.where(v>=1<<23,v-(1<<24),v)/2**23

def load(p): q=np.loadtxt(p); return q[:,0],69+12*np.log2(q[:,1]/440),q[:,2]
def align(a,b):  # note numbers, unmatched cost 1
    n,m=len(a),len(b); D=np.zeros((n+1,m+1)); D[:,0]=np.arange(n+1); D[0]=np.arange(m+1)
    for i in range(1,n+1):
        for j in range(1,m+1): D[i,j]=min(D[i-1,j-1]+(0 if abs(a[i-1]-b[j-1])<.6 else 1.5),D[i-1,j]+1,D[i,j-1]+1)
    i,j,r=n,m,[]
    while i and j:
        if D[i,j]==D[i-1,j-1]+(0 if abs(a[i-1]-b[j-1])<.6 else 1.5): 
            if abs(a[i-1]-b[j-1])<.6: r.append((i-1,j-1))
            i-=1;j-=1
        elif D[i,j]==D[i-1,j]+1:i-=1
        else:j-=1
    return D[n,m],r[::-1]
def best(us,them):
    a=[x[1] for x in O[us]['notes']]; t,m,d=load(glob.glob(URMP+'/*/'+them)[0]); c=min(((align(a,m+s),s) for s in range(-26,27)),key=lambda x:x[0][0]); return a,t,m,d,c

def feats(x,win):  # 100 frames per second: level and brightness (level of the difference over that of the signal), dB
    d=np.diff(x,prepend=0)*48000/(2*np.pi*1000); k=np.hanning(win); k/=k.sum(); n=len(x)//480
    e=lambda y: np.convolve(np.pad(np.add.reduceat(y*y,np.arange(0,len(y),48))[:n*10]/48,(0,0)),np.hanning(win//48)/np.hanning(win//48).sum(),'same')[::10]
    a,b=e(x),e(d); return 10*np.log10(a+1e-12),10*np.log10((b+1e-14)/(a+1e-12))

def passes(us,them,sh):
    a=np.array([x[1] for x in O[us]['notes']]); q=np.array([x[0] for x in O[us]['notes']]); t,m,d=load(glob.glob(URMP+'/*/'+them)[0]); x=m+sh
    return a,q,t,x,d

V=[('violin','violin contrapunctus','1_vn'),('viola','viola contrapunctus','2_vn'),('cello','cello contrapunctus','3_va'),('bass','bass contrapunctus','4_vc')]
def fugue():
    """Contrapunctus I on the time of the quartet that plays it (no. 32): the common beat, and half of the distance of each player to it."""
    m={}
    for id,us,them in V:
        a,t,mm,d,((c,r),s)=best(us,'Notes_'+them+'_32*'); m[id]=dict(a=a,t=t,d=d,r=r,q=np.array([x[0] for x in O[us]['notes']]),L=np.array([x[2] for x in O[us]['notes']]),sl=[x[3] for x in O[us]['notes']],them=them)
    # the common beat: median of the players at each onset, smoothed, then half of each one's deviation
    P={}
    for id in m:
        for i,j in m[id]['r']: P.setdefault(m[id]['q'][i],[]).append(m[id]['t'][j])
    qs=np.array(sorted(P)); T=np.array([np.median(P[q]) for q in qs]); w=np.array([len(P[q]) for q in qs],float)
    grid=np.arange(0,1272,4.); base=np.polyfit(qs[qs<1200],T[qs<1200],1); dev=T-np.polyval(base,qs)
    K=np.exp(-.5*((grid[:,None]-qs[None])/6)**2)*w; beat=np.polyval(base,grid)+(K*np.clip(dev,-2,2)).sum(1)/K.sum(1)
    at=lambda q: np.interp(q,grid,beat); t0=at(0); out={}
    print('beat map: bpm per 4 bars',np.round(64*15/np.diff(at(np.arange(0,1217,64)))).astype(int),'end',at(1270)-t0)
    for id in m:
        z=m[id]; f=np.loadtxt(glob.glob(URMP+f'/32*/F0s_{z["them"]}*')[0]); x=wav(glob.glob(URMP+f'/32*/AuSep_{z["them"]}*')[0]); lv,br=feats(x,2880 if id=='bass' else 1920)
        J=dict(z['r']); notes=[]; on=[]
        for i in range(len(z['a'])):
            g=at(z['q'][i]); 
            if i in J: g+=np.clip(.5*(z['t'][J[i]]-g),-.035,.035)
            on.append(g)
        N=int((at(1270)-t0+2.2)*100); cents=np.zeros(N); LV=np.full(N,np.nan); BR=np.full(N,np.nan); lead=.3
        for i in range(len(on)):
            q=z['q'][i]; end=q+z['L'][i]; last=i==len(on)-1; tied=not last and abs(z['q'][i+1]-end)<.01; e=on[i+1] if tied else at(end); s=on[i]
            j=J.get(i); k0,k1=int(round((s-t0+lead)*100)),int(round((e-t0+lead)*100)); n=dict(on=s-t0+lead,end=e-t0+lead,midi=z['a'][i],slur=z['sl'][i],rest=0 if tied else 1,rec=j is not None)
            if j is not None:
                rs=z['t'][j]; re=rs+z['d'][j]; nx=z['t'][j+1] if j+1<len(z['t']) and J.get(i+1)==j+1 and tied else re; u=rs+(nx-rs)*(np.arange(k1-k0)+.5)/max(1,k1-k0)
                k=(f[:,0]>rs+.02)&(f[:,0]<re-.02)&(f[:,1]>0); c=1200*np.log2(np.maximum(f[k,1],1)/(440*2**((z['a'][i]-69)/12))); ok=abs(c)<95
                if ok.sum()>3: cents[k0:k1]=np.interp(u,f[k,0][ok],c[ok]); n['tune']=float(np.mean(c[ok]))
                LV[k0:k1]=np.interp(u*100,np.arange(len(lv)),lv); BR[k0:k1]=np.interp(u*100,np.arange(len(br)),br)
            notes.append(n)
        ok=~np.isnan(LV); out[id+' contrapunctus']=dict(notes=notes,frames=N,cents=np.round(cents,1).tolist(),level=[None if np.isnan(v) else round(float(v),2) for v in LV],bright=[None if np.isnan(v) else round(float(v),2) for v in BR])
        tn=[n['tune'] for n in notes if 'tune' in n]; ln=[n['end']-n['on'] for n in notes]
        print(f"{id:7s} notes {len(notes)} tuning median {np.median(tn):+.0f} c, sd {np.std(tn):.0f} | level p5..p95 {np.percentile(LV[ok],5):.0f}..{np.percentile(LV[ok],95):.0f} dB | bright {np.percentile(BR[ok],5):.0f}..{np.percentile(BR[ok],95):.0f} dB | shortest {min(ln)*1000:.0f} ms")
    return out

def brass(us,them,au,sh):
    a,q,t,x,d=passes(us,them,sh); nA=int((q<95.99).sum()); seq=np.concatenate([a[:nA],a[:nA],a[nA:],a[nA:]]); c,r=align(seq,x); lv,_=feats(wav(glob.glob(URMP+'/07*/'+au)[0]),1920); J={}
    for i,j in r:
        if i<nA: J[i]=(t[j],d[j])
        elif i>=2*nA+len(a)-nA: J[i-nA-(len(a)-nA)]=(t[j],d[j])
    return a,q,J,lv
def pool(files):
    P=[]
    for f in files:
        F=np.loadtxt(glob.glob(URMP+'/'+f.replace('/','/F0s_'))[0]); N=np.loadtxt(glob.glob(URMP+'/'+f.replace('/','/Notes_'))[0])
        for t,h,d in N:
            m=69+12*np.log2(h/440); k=(F[:,0]>t+.02)&(F[:,0]<t+d-.03); f0=F[k,1]
            if len(f0)<12 or (f0<=0).mean()>.05: continue
            c=1200*np.log2(np.maximum(f0,1)/(440*2**((round(m)-69)/12))); c=np.interp(np.arange(len(c)),np.flatnonzero(f0>0),c[f0>0]); c-=np.median(c)
            if np.abs(c).max()>70: continue
            slow=G(c,9,mode='mirror'); P.append(dict(c=c,len=len(c),ext=np.abs(c-slow)[min(20,len(c)//3):].mean()*1.57,src=f))
    return P
def air():
    """The Air: the time and the dynamics of a trumpet and a trombone (no. 07), the vibratos of the string players of three other pieces."""
    V=brass('violin air','Notes_1_tpt_07*','AuSep_1*',11); C=brass('cello air','Notes_2_tbn_07*','AuSep_2*',-1)
    # one beat map; the cut between the two sections is closed with the tempo around it
    pts=[]
    for a,q,J,lv in (V,C): pts+=[(q[i],J[i][0],i) for i in J]
    def fit(lo,hi):
        p=np.array([(x,y) for x,y,_ in pts if lo<=x<hi and x<250]); f=np.polyfit(p[:,0],p[:,1],1); g=np.arange(lo,hi+.1,2); w=np.exp(-.5*((g[:,None]-p[:,0][None])/3.5)**2); return g,np.polyval(f,g)+(w*(p[:,1]-np.polyval(f,p[:,0]))).sum(1)/(w.sum(1)+1e-9),f
    gA,bA,fA=fit(0,96); gB,bB,fB=fit(96,298); off=bB[0]-bA[-1]
    # after the last short notes the recordings hold the final chord
    last=max((q[i],J[i][0]) for a,q,J,lv in (V,C) for i in J); 
    def at(x): x=np.asarray(x,float); return np.where(x<96,np.interp(x,gA,bA),np.interp(x,gB,bB)-off)
    t0=float(at(0)); real=lambda x,y: y if x<96 else y-off
    print('A %.1f bpm, B %.1f bpm, length %.1f s'%(15/fA[0],15/fB[0],at(298)-t0),'bpm per bar',np.round(240/np.diff(at(np.arange(0,298,16))),1))
    lead=.3; N=int((float(at(298))-t0+2.4)*100); out={}
    dev={}   # smoothed dynamics of the two, on our time
    for name,(a,q,J,lv) in (('v',V),('c',C)):
        y=np.full(N,np.nan)
        for i in range(len(a)):
            if i not in J: continue
            L=O['violin air' if name=='v' else 'cello air']['notes'][i][2]; s=float(at(q[i]))-t0+lead; e=float(at(q[i]+L))-t0+lead; k0,k1=int(s*100),int(e*100); rs,rd=J[i]
            if k1-k0<3: continue
            u=rs+rd*(.06+.86*(np.arange(k1-k0)+.5)/(k1-k0)); y[k0:k1]=np.interp(u*100,np.arange(len(lv)),lv)
        ok=~np.isnan(y); y=np.interp(np.arange(N),np.flatnonzero(ok),y[ok]); mid=np.percentile(y,60); dev[name]=np.clip(y-mid,-9,6)
        print(name,'dynamics p5 p50 p95',np.round(np.percentile(dev[name],[5,50,95]),1))
    both=G((dev['v']+dev['c'])/2,40)*.8
    PO={'violin':pool(['32*/1_vn*','32*/2_vn*','19*/2_vn*','38*/1_vn*','38*/2_vn*']),'viola':pool(['32*/3_va*','38*/3_va*']),'cello':pool(['32*/4_vc*','19*/3_vc*','38*/4_vc*'])}
    for k,p in PO.items(): print(k,'pool',len(p),'over 1 s',sum(x['len']>100 for x in p),'vibrato extent of the long ones, cents',np.round(np.percentile([x['ext'] for x in p if x['len']>70],[10,50,90]),1))
    rng=np.random.default_rng(3)
    for us,key in (('violin air','violin'),('violin air-2','violin'),('viola air','viola'),('cello air','cello')):
        A=O[us]['notes']; J=V[2] if us=='violin air' else C[2] if us=='cello air' else {}; y=dev['v'] if us=='violin air' else dev['c'] if us=='cello air' else both; w=.8 if J else 1
        P=PO[key]; used={}; on=[]
        for i,(q,m,L,sl) in enumerate(A):
            g=float(at(q)); 
            if i in J: g+=np.clip(.6*(real(q,J[i][0])-g),-.045,.045)
            on.append(g)
        cents=np.zeros(N); notes=[]; LV=[None]*N; src={}
        for i,(q,m,L,sl) in enumerate(A):
            tied=i+1<len(A) and abs(A[i+1][0]-q-L)<.01; s=on[i]-t0+lead; e=(on[i+1] if tied else float(at(q+L)))-t0+lead; k0,k1=round(s*100),round(e*100); n=k1-k0; notes.append(dict(on=s,end=e,midi=m,slur=sl,rest=0 if tied else 1,rec=True))
            best,low=None,1e9
            med=np.median([x['ext'] for x in P if x['len']>70])
            for j,x in enumerate(P):
                r=np.log(n/x['len']); c=(1.2*r if r>0 else -.5*r)+1.5*np.exp(-(i-used.get(j,-99))/8)+(.04*abs(min(x['ext'],30)-1.15*med) if n>45 else 0)
                if c<low: low,best=c,j
            used[best]=i; x=P[best]; src[x['src'][:2]]=src.get(x['src'][:2],0)+n; u=np.arange(n); hi=x['len']-6; turn=int(x['len']*.35); span=max(1,hi-turn); v=(u-hi)%(2*span); v=np.where(u<=hi,u,np.where(v<span,hi-v,turn+v-span)); cents[k0:k1]=x['c'][np.clip(v,0,x['len']-1).astype(int)]
            for k in range(k0,min(k1,N)): LV[k]=round(float(w*y[k]),2)
        out[us]=dict(notes=notes,frames=N,cents=np.round(cents,1).tolist(),level=LV,bright=None); print(us,len(notes),'gestures from',{k:f'{v/100:.0f} s' for k,v in src.items()},'shortest %.0f ms'%min((n['end']-n['on'])*1000 for n in notes))
    return out

json.dump({**fugue(), **air()}, open(os.path.join(WORK, 'targets.json'), 'w'))
