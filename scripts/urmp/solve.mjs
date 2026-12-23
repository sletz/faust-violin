// The bow of a voice, solved so that the model (that of the original, in Node) follows the loudness and the brightness that targets.py measured,
// and the finger, corrected until every note is in tune. Each round plays the whole voice, measures it and corrects the curves.
//   node scripts/urmp/solve.mjs WORK "violin air"    one voice, about 1.5 min; writes WORK/take-violin-air.json
import { INSTRUMENTS } from '../../tests/cremona.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './encode.mjs';
import { performance as clock } from 'node:perf_hooks';
// cap: the largest force with a bow of ordinary speed; a slower one gets less (slow and heavy, the pitch jumps inside the notes). Without it, 1.2.
// smooth: how smooth the bow speed is, in frames of 10 ms (the heavy strings of the bass follow every change of it). bow: the rounds that change the
// bow; the nine that follow only correct the finger of the notes that are out of tune.
// attack: how much less force the start of a stroke gets (takes.js), so that a low string catches the bow at once; soft: how much slower the bow is there,
// only once the bow is settled: its rounds would make up for it. Four more rounds then slow the bow of the attacks that still stick out.
const SETTINGS = {
  'violin contrapunctus': { bow: 6, cap: .4 }, 'viola contrapunctus': { bow: 6, cap: .4 }, 'cello contrapunctus': { bow: 7, attack: .2, soft: .3 }, 'bass contrapunctus': { bow: 7, cap: .1, smooth: 7, attack: .15 },
  'violin air': { bow: 7 }, 'violin air-2': { bow: 7 }, 'viola air': { bow: 8, cap: .4 }, 'cello air': { bow: 8, cap: .1 },
};
const [work,key]=process.argv.slice(2),{bow,cap:CAP=0,smooth:SM=3,attack,soft}=SETTINGS[key],calm=soft?bow+4:bow,rounds=calm+(soft?7:9),[id,pid]=key.split(' '),file=key.replace(' ','-'),I=INSTRUMENTS[id],{Violin}=I.model,SR=48000;
const V=JSON.parse(readFileSync(`${work}/targets.json`))[key],P=I.performance.PIECES.find(p=>p.id===pid),n=V.frames,KN=[50,55,11,5.6,20,85,25,30,0,75,100];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),gauss=(x,w)=>{const y=new Float64Array(x.length);for(let k=0;k<x.length;k++){let a=0,b=0;for(let j=-3*w|0;j<=3*w;j++){const m=k+j;if(m<0||m>=x.length||!Number.isFinite(x[m]))continue;const g=Math.exp(-.5*(j/w)**2);a+=g*x[m];b+=g}y[k]=b?a/b:0}return y};
const win=id==='bass'?2880:1920;
function features(x){const h=480,N=Math.floor(x.length/h),A=new Float64Array(N),B=new Float64Array(N),m=win/48|0,e=new Float64Array(x.length/48|0),f=new Float64Array(e.length),k=48000/(2*Math.PI*1000);let p=0;
 for(let i=0;i<e.length;i++){let a=0,b=0;for(let j=0;j<48;j++){const v=x[i*48+j],d=(v-p)*k;p=v;a+=v*v;b+=d*d}e[i]=a/48;f[i]=b/48}
 let s=0;const w=Array.from({length:m},(_,i)=>{const v=.5-.5*Math.cos(2*Math.PI*i/(m-1));s+=v;return v});
 for(let q=0;q<N;q++){let a=0,b=0;for(let i=0;i<m;i++){const t=q*10+i-(m>>1);if(t>=0&&t<e.length){a+=w[i]*e[t];b+=w[i]*f[t]}}A[q]=10*Math.log10(a/s+1e-12);B[q]=10*Math.log10((b/s+1e-14)/(a/s+1e-12))}return{A,B}}
function render(ev,track,seconds){const v=new Violin(SR);v.setParams(KN,true);v.load(ev,0,track);const N=Math.ceil(seconds*SR),L=new Float64Array(N),R=new Float64Array(N),l=new Float32Array(128),r=new Float32Array(128);for(let i=0;i<N;i+=128){v.render(l,r,128);for(let j=0;j<128&&i+j<N;j++){L[i+j]=l[j];R[i+j]=r[j]}}return L.map((a,i)=>(a+R[i])/2)}
const sec=n/100,M=Math.min(n,sec*100|0),note=new Int32Array(n).fill(-1);V.notes.forEach((q,i)=>{for(let k=Math.round(q.on*100);k<Math.round(q.end*100)&&k<n;k++)note[k]=i});
// the left hand: every note centred, half of its drift, the vibrato in after .1 s
const centre=new Float64Array(n),vib=new Float64Array(n);
V.notes.forEach((q,i)=>{const a=Math.round(q.on*100),b=Math.min(n,Math.round(q.end*100)),c=V.cents.slice(a,b);if(!q.rec||c.length<4)return;const w=Math.min(9,c.length/4),mir=new Float64Array(3*c.length);for(let k=0;k<c.length;k++){mir[c.length+k]=c[k];mir[c.length-1-k]=2*c[0]-c[k];mir[2*c.length+k]=2*c[c.length-1]-c[c.length-1-k]}const g=gauss(mir,w).slice(c.length,2*c.length),mean=g.reduce((x,y)=>x+y,0)/c.length,en=k=>clamp((k-10)/20,0,1);let sw=0,su=0;for(let k=0;k<c.length;k++){sw+=en(k)*(c[k]-g[k]);su+=en(k)}sw/=su||1;
 for(let k=0;k<c.length;k++){centre[a+k]=clamp(.5*(g[k]-mean),-10,10);vib[a+k]=clamp(en(k)*(c[k]-g[k]-sw),-45,45);}});
// the voice as perform() plays it from the score: its level is kept
const now=I.performance.perform({...P,replay:undefined}),T0=clock.now(),y0=render(now.events,now.track,Math.min(sec,40)),f0=features(y0);
const sel=(A)=>{const m=Math.max(...A),x=Array.from(A).filter(v=>v>m-30).sort((a,b)=>a-b);return x[x.length*.6|0]},level=sel(f0.A);
// targets: the deviation from the mean of the voice; the brightness from its line over the pitch
const ok=k=>note[k]>=0&&V.level[k]!=null&&V.notes[note[k]].rec;
const lr=[];for(let k=0;k<M;k++)if(ok(k))lr.push(V.level[k]);lr.sort((a,b)=>a-b);const mid=lr[lr.length*.6|0];
const line=(B)=>{let s=0,x=0,y=0,xx=0,xy=0;for(let k=0;k<M;k++)if(ok(k)&&V.level[k]>mid-15&&Number.isFinite(B[k])){const m=V.notes[note[k]].midi;s++;x+=m;y+=B[k];xx+=m*m;xy+=m*B[k]}const b=(s*xy-x*y)/(s*xx-x*x),a=(y-b*x)/s;return m=>a+b*m};
const rl=V.bright?line(V.bright):null,bl=line(f0.B.length>=M?f0.B:Float64Array.from({length:M},(_,k)=>k<f0.B.length?f0.B[k]:NaN));
const tL=new Float64Array(n).fill(NaN),tB=new Float64Array(n).fill(NaN);for(let k=0;k<n;k++)if(ok(k)){tL[k]=level+clamp(V.level[k]-mid,-16,pid==='contrapunctus'?4:6);tB[k]=rl?clamp(.7*(V.bright[k]-rl(V.notes[note[k]].midi)),-4,4):clamp(.3*(V.level[k]-mid),-2.5,2)}
const x=new Float64Array(n),d=new Float64Array(n);let y,f,settled=false;
// intonation: the mean of a note and its start are measured, and the finger corrects them. The friction amplifies the smallest change, so what is
// tuned is the take as the page reads it; in the last rounds a note in tune is left alone, and the round with the fewest others is kept.
const corr=V.notes.map(()=>[0,0]);let best=null,low=1e9;const ease=V.notes.map(()=>0);
function pitch(x,f0,t0,t1){const p=SR/f0,W=Math.max(1200,8*p|0),K=Math.max(2,Math.round(500/p)),lo=Math.floor(K*p*.965),hi=Math.ceil(K*p*1.036);let s=0,c=0,N=0;for(let a=t0*SR|0;a+W+hi<Math.min(x.length,t1*SR+hi);a+=960){let b=-1,at=0;N++;const A=[];let e0=0;for(let i=0;i<W;i+=2)e0+=x[a+i]**2;for(let l=lo;l<=hi;l++){let u=0,v=0;for(let i=0;i<W;i+=2){const z=x[a+l+i];u+=x[a+i]*z;v+=z*z}const q=u/Math.sqrt(e0*v+1e-20);A.push(q);if(q>b){b=q;at=l-lo}}if(b<.75||!at||at===A.length-1)continue;const m=lo+at+.5*(A[at-1]-A[at+1])/(A[at-1]-2*A[at]+A[at+1]);s+=1200*Math.log2(K*p/m);c++}return{m:c?s/c:NaN,firm:N?c/N:1}}
function tune(y,settled,round){let total=0,off=0;const before=corr.map((c,i)=>[...c,ease[i]]);V.notes.forEach((q,i)=>{const L=q.end-q.on,h=440*2**((q.midi-69)/12);if(L<(settled?.3:.17)||q.end>sec)return; // the measure of a shorter one is not worth a correction

 const{m,firm}=pitch(y,h,q.on+(L>.3?.1:.05),q.end-.03),a=L>.35?pitch(y,h,q.on+.04,q.on+.04+Math.max(.1,9/h+.05)).m:NaN,wrong=Number.isFinite(m)?Math.abs(m-1):20,late=Number.isFinite(a)&&Number.isFinite(m)?a-m:0;
 total+=Math.max(0,wrong-2)**2+(firm<.7?100:0)+.02*Math.max(0,Math.abs(late)-12)**2;if(wrong>4||firm<.7)off++;
 if(settled&&wrong<3&&firm>=.7&&Math.abs(late)<20)return;
 if(firm<.7&&settled){corr[i][0]=clamp(corr[i][0]+4*Math.sin(7*round+i),-30,30);ease[i]+=.2;return} // a rough note: a lighter bow, and another place for the finger
 if(!Number.isFinite(m))return;corr[i][0]=clamp(corr[i][0]-(settled?.6:.8)*(m-1),-30,30);if(Number.isFinite(a))corr[i][1]=clamp(corr[i][1]-(settled?.4:.7)*(a-m),-6,24)});
 if(settled){console.log(`round ${round}: ${off} notes out of tune, ${total.toFixed(0)}`);if(round>=calm&&total<low){low=total;best=before}}}
const take=r=>encode({frames:n,attack,soft:r>=bow?soft:0,notes:V.notes.map((q,i)=>({on:q.on,end:q.end,rest:q.rest,centre:corr[i][0],start:corr[i][1]})),drift:centre,vibrato:vib,speed:x,force:d.map((v,k)=>note[k]<0?v:Math.max(-1.2,v-ease[note[k]]))});
// an attack more than 2 dB louder or brighter than what follows gets a slower and lighter bow, over its first 200 ms
function soften(){V.notes.forEach(q=>{const a=Math.round(q.on*100);if(q.slur||q.end-q.on<.42||a+36>f.A.length)return;const over=z=>Math.max(...z.slice(a,a+15))-z.slice(a+20,a+35).reduce((s,v)=>s+v,0)/15,l=clamp(over(f.A)-2,0,8),b=clamp(over(f.B)-2,0,8);
 for(let u=-2;u<20&&a+u<n;u++){const w=Math.min(1,2-u/10),k=a+u;if(k<0)continue;x[k]=Math.max(-1.9,x[k]-w*(.5*l+.15*b)/8.686);d[k]=Math.max(-1.2,d[k]-.012*w*b)}})}
const report=(r)=>{let a=0,b=0,c=0,A=[],B=[];for(let k=20;k<M-20;k++)if(Number.isFinite(tL[k])&&tL[k]>level-14){const u=f.A[k]-tL[k],v=f.B[k]-bl(V.notes[note[k]].midi)-tB[k];a+=u*u;b+=v*v;c++;A.push([tL[k],f.A[k]])}const m0=A.reduce((s,q)=>s+q[0],0)/c,m1=A.reduce((s,q)=>s+q[1],0)/c;let s=0,s0=0,s1=0;for(const[p,q]of A){s+=(p-m0)*(q-m1);s0+=(p-m0)**2;s1+=(q-m1)**2}console.log(key.padEnd(20),r,'level error',Math.sqrt(a/c).toFixed(2),'dB, correlation',(s/Math.sqrt(s0*s1)).toFixed(3),'| brightness error',Math.sqrt(b/c).toFixed(2),'dB',((clock.now()-T0)/1000|0)+' s')};
for(let r=0;r<=rounds;r++){if(r===rounds)best.forEach(([c,s,e],i)=>{corr[i]=[c,s];ease[i]=e});const now=I.performance.perform({...P,replay:take(r)});y=render(now.events,now.track,sec);f=features(y);report(r);if(r===rounds)break;
 if(r>=3)tune(y,r>=bow,r);if(r>=bow){if(r<calm)soften();continue}const e=new Float64Array(n).fill(NaN),g=new Float64Array(n).fill(NaN);for(let k=0;k<Math.min(M,f.A.length);k++)if(Number.isFinite(tL[k])){e[k]=clamp(tL[k]-f.A[k],-8,8);g[k]=clamp(tB[k]-(f.B[k]-bl(V.notes[note[k]].midi)),-6,6)}
 const es=gauss(e,r<4?Math.max(5,SM):SM),gs=gauss(g,12);for(let k=0;k<n;k++){x[k]=clamp(x[k]+.6*es[k]/8.686,-1.9,0.9);d[k]=clamp(d[k]*.95+.2*gs[k],-1.2,CAP?clamp(CAP+.9*x[k],-.4,1.2):1.2)}}
writeFileSync(`${work}/take-${file}.json`,JSON.stringify(take(rounds)));
