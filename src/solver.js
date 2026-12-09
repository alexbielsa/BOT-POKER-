
// ===== Solver CFR+ de un juego abstracto postflop heads-up =====
// Cada jugador tiene una fuerza de 0 a NB-1 (percentil de equidad). Bote 1, apuestas de 33%, 75% o 125%, una subida a 3x.
const NB=25,SIZES=[0.33,0.75,1.25];
const SOLVER={nodes:{},iters:0,ready:false};
function solve(ITERS){
  const N=SOLVER.nodes;
  // árbol: [ruta, jugador(0=OOP,1=IP), acciones]
  function mk(path,pl,c0,c1,facing){
    const acts=[];
    if(!facing){acts.push(['k']);SIZES.forEach((s,i)=>acts.push(['b',i]))}
    else{acts.push(['f'],['c']);if(!path.endsWith('r'))acts.push(['r'])}
    const node={path,pl,c:[c0,c1],acts,R:new Float64Array(NB*acts.length),S:new Float64Array(NB*acts.length),kids:[]};
    N[path]=node;
    const pot=1+c0+c1,o=1-pl;
    for(const a of acts){
      const c=[c0,c1];
      if(a[0]==='k'){node.kids.push(pl===0?mk('k',1,c0,c1,false):{sd:true,c})}
      else if(a[0]==='b'){const b=pot*SIZES[a[1]];c[pl]+=b;node.kids.push(mk(path+'b'+a[1],o,c[0],c[1],true))}
      else if(a[0]==='f'){node.kids.push({fold:pl,c})}
      else if(a[0]==='c'){c[pl]=c[o];node.kids.push({sd:true,c})}
      else{c[pl]=c[o]*3;node.kids.push(mk(path+'r',o,c[0],c[1],true))}
    }
    return node;
  }
  const root=mk('',0,0,0,false);
  const strat=(n,b,out)=>{const A=n.acts.length;let s=0;for(let a=0;a<A;a++)s+=n.R[b*A+a];for(let a=0;a<A;a++)out[a]=s>0?n.R[b*A+a]/s:1/A};
  // devuelve utilidades contrafactuales [u0(NB), u1(NB)]
  function walk(n,r0,r1,w){
    if(!n.acts){
      const u0=new Float64Array(NB),u1=new Float64Array(NB),c=n.c,W=1+c[1],L=-c[0],T=(1+c[1]-c[0])/2;
      if(n.fold!==undefined){const v0=n.fold===0?L:W;let s0=0,s1=0;for(let k=0;k<NB;k++){s0+=r0[k];s1+=r1[k]}for(let k=0;k<NB;k++){u0[k]=s1*v0;u1[k]=s0*(1-v0)}}
      else{let b1=0,a1=0,b0=0,a0=0;for(let k=0;k<NB;k++){a1+=r1[k];a0+=r0[k]}
        for(let k=0;k<NB;k++){a1-=r1[k];a0-=r0[k];u0[k]=b1*W+r1[k]*T+a1*L;u1[k]=b0*(1-L)+r0[k]*(1-T)+a0*(1-W);b1+=r1[k];b0+=r0[k]}}
      return[u0,u1];
    }
    const A=n.acts.length,p=n.pl,sg=new Float64Array(NB*A),tmp=new Array(A);
    for(let b=0;b<NB;b++){strat(n,b,tmp);for(let a=0;a<A;a++)sg[b*A+a]=tmp[a]}
    const up=new Float64Array(NB),uo=new Float64Array(NB),cu=[];
    for(let a=0;a<A;a++){
      const rr=new Float64Array(NB),rp=p===0?r0:r1;for(let b=0;b<NB;b++)rr[b]=rp[b]*sg[b*A+a];
      const u=p===0?walk(n.kids[a],rr,r1,w):walk(n.kids[a],r0,rr,w);cu.push(u[p]);
      for(let b=0;b<NB;b++){up[b]+=sg[b*A+a]*u[p][b];uo[b]+=u[1-p][b]}
    }
    const rp=p===0?r0:r1;
    for(let b=0;b<NB;b++)for(let a=0;a<A;a++){const k=b*A+a;n.R[k]=Math.max(0,n.R[k]+cu[a][b]-up[b]);n.S[k]+=w*rp[b]*sg[k]}
    return p===0?[up,uo]:[uo,up];
  }
  const u=new Float64Array(NB).fill(1/NB);
  for(let t=1;t<=ITERS;t++)walk(root,u,u,t);
  SOLVER.iters=ITERS;SOLVER.ready=true;
  for(const k in N){const n=N[k],A=n.acts.length;n.avg=[];for(let b=0;b<NB;b++){let s=0;for(let a=0;a<A;a++)s+=n.S[b*A+a];n.avg.push(n.acts.map((_,a)=>s>0?n.S[b*A+a]/s:1/A))}}
}
const ANAME=a=>a[0]==='k'?'pasar':a[0]==='b'?`apostar ${Math.round(SIZES[a[1]]*100)}%`:a[0]==='f'?'retirarse':a[0]==='c'?'pagar':'subir';

// Perfil del rival a partir de sus estadísticas (40+ manos)
function profile(st){
  if(!st||st.h<40)return null;const vp=st.vp/st.h,af=st.agg/Math.max(1,st.cal);
  if(af>=3.5&&vp>=0.3)return'maniaco';if(vp>=0.38&&af<1.2)return'station';if(vp<=0.15)return'nit';return null;
}
const PNAME={maniaco:'maníaco',station:'calling station',nit:'nit (muy tight)'};
function solverDecide(v,eq,P,R){
  const nn=v.n||6,key=p=>(p+nn-1)%nn,oop=key(v.pos)<key(v.opps[0].pos),toCall=v.toCall;
  let path;
  if(toCall===0)path=oop?'':'k';
  else if(v.raises<=1){const s=v.cur/Math.max(1,v.pot-v.cur-v.myBet),i=s<0.54?0:s<1?1:2;path=(oop?'kb':'b')+i}
  else path=oop?'b1r':'kb1r';
  const n=SOLVER.nodes[path];if(!n)return null;
  const b=Math.min(NB-1,Math.floor(eq*NB)),pr=n.avg[b].slice(),A=n.acts,ix=t=>A.findIndex(a=>a[0]===t),hi=b/NB;
  const prof=P.model?profile(v.opps[0].st):null,e=P.exploit;let dev='';
  const move=(from,to,f)=>{let m=0;for(const i of from){const d=pr[i]*f;pr[i]-=d;m+=d}pr[to]+=m;return m};
  const bets=A.map((a,i)=>a[0]==='b'?i:-1).filter(i=>i>=0);
  if(prof&&e>0){
    if(ix('k')>=0){
      if(prof==='station'){if(hi<0.55&&move(bets,ix('k'),e)>0.01)dev='no farolear: paga demasiado';else if(hi>=0.6&&move([ix('k')],bets[1],e)>0.01)dev='apostar más por valor: paga con peor'}
      else if(prof==='nit'){if(hi<0.45&&move([ix('k')],bets[0],e*0.6)>0.01)dev='farolear más: se retira mucho'}
      else if(prof==='maniaco'){if(hi>=0.75&&move([ix('k')],bets[1],e)>0.01)dev='apostar fuerte por valor: paga y sube con poco'}
    }else{
      if(prof==='station'||prof==='nit'){if(hi<0.75){const r=ix('r');let m=move([ix('c')],ix('f'),e*0.5);if(r>=0&&hi<0.5)m+=move([r],ix('f'),e);if(m>0.01)dev='retirarse más: cuando apuesta, lo tiene'}}
      else if(prof==='maniaco'){if(hi>=0.3&&move([ix('f')],ix('c'),e)>0.01)dev='pagar más: farolea a menudo'}
    }
  }
  let u=R(),k=0;for(;k<pr.length-1;k++){u-=pr[k];if(u<0)break}
  const a=A[k],strat=dev?`Explotar al ${PNAME[prof]}`:'GTO base (solver)';
  const why=`Fuerza ${b+1}/${NB} (equidad ${Math.round(eq*100)}%). ${dev?'Desvío: '+dev+'. ':''}Elijo ${ANAME(a)} (${Math.round(pr[k]*100)}% de las veces aquí)`;
  if(a[0]==='k')return{a:'k',why,strat};if(a[0]==='f')return{a:'f',why,strat};if(a[0]==='c')return{a:'c',why,strat};
  let to=a[0]==='b'?v.pot*SIZES[a[1]]:v.cur*3;to=Math.round(to);if(to>=v.myBet+v.stack*0.6)to=v.myBet+v.stack;
  return{a:'r',to,why,strat};
}

// ===== Solver preflop heads-up (CFR+, 20 grupos de manos, 100 bb) =====
const NBP=20,PRE={nodes:{},ready:false,iters:0,EQ:null};
const preB=(a,b)=>NBP-1-Math.min(NBP-1,Math.floor(HPCT[cls(a,b)]*NBP)); // 19 = mejor grupo
function samplePct(lo,hi,R){const u=(lo+(hi-lo)*R())*1326;let j=0;while(j<168&&CUM[j]<u)j++;const c=ORD[j],r=(c/13)|0,k=c%13,s1=(R()*4)|0;let s2=(R()*3)|0;if(s2>=s1)s2++;
  if(r===k)return[r*4+s1,r*4+s2];if(r>k)return[r*4+s1,k*4+s1];return[k*4+s1,r*4+s2]}
function solvePre(ITERS){
  const R=mulberry(777),EQ=[...Array(NBP)].map(()=>new Float64Array(NBP)),S=160,h=[0,0,0,0,0,0,0];
  for(let i=0;i<NBP;i++)for(let j=i;j<NBP;j++){let w=0,n=0;
    for(let t=0;t<S;t++){const pa=(NBP-1-i)/NBP,pb=(NBP-1-j)/NBP,A=samplePct(pa,pa+1/NBP,R),B=samplePct(pb,pb+1/NBP,R);
      if(A[0]===B[0]||A[0]===B[1]||A[1]===B[0]||A[1]===B[1])continue;const used=new Set([...A,...B]),bd=[];
      while(bd.length<5){const c=(R()*52)|0;if(!used.has(c)){used.add(c);bd.push(c)}}
      const x=ev(A.concat(bd)),y=ev(B.concat(bd));w+=x>y?1:x===y?0.5:0;n++}
    EQ[i][j]=n?w/n:0.5;EQ[j][i]=1-EQ[i][j]}
  PRE.EQ=EQ;const N=PRE.nodes;
  // árbol: p0 = botón/ciega pequeña, p1 = ciega grande. Cantidades en bb.
  const ST=100;
  function mk(path,pl,c,acts){const node={path,pl,c,acts:acts.map(a=>a[0]),R:new Float64Array(NBP*acts.length),S:new Float64Array(NBP*acts.length),kids:acts.map(a=>a[1])};N[path]=node;return node}
  const L=(c,f)=>({leaf:true,c,fold:f});
  const fc=(path,pl,c)=>{const o=1-pl,cc=c.slice();cc[pl]=c[o];return mk(path,pl,c,[['f',L(c,pl)],['c',L(cc)]])};
  const J=(c,pl)=>{const x=c.slice();x[pl]=ST;return x};
  const root=mk('',0,[0.5,1],[
    ['f',L([0.5,1],0)],
    ['l',mk('l',1,[1,1],[['k',L([1,1])],['r',mk('lr',0,[1,4],[['f',L([1,4],0)],['c',L([4,4])],['j',fc('lrj',1,[ST,4])]])],['j',fc('lj',0,[1,ST])]])],
    ['r',mk('r',1,[2.5,1],[['f',L([2.5,1],1)],['c',L([2.5,2.5])],['3',mk('r3',0,[2.5,9],[['f',L([2.5,9],0)],['c',L([9,9])],['j',fc('r3j',1,[ST,9])]])],['j',fc('rj',0,[2.5,ST])]])],
    ['j',fc('j',1,[ST,1])]]);
  const strat=(n,b,out)=>{const A=n.acts.length;let s=0;for(let a=0;a<A;a++)s+=n.R[b*A+a];for(let a=0;a<A;a++)out[a]=s>0?n.R[b*A+a]/s:1/A};
  function walk(n,r0,r1,w){
    if(n.leaf){const u0=new Float64Array(NBP),u1=new Float64Array(NBP),c=n.c,pot=c[0]+c[1];
      for(let i=0;i<NBP;i++)for(let j=0;j<NBP;j++){const v=n.fold===0?-c[0]:n.fold===1?c[1]:EQ[i][j]*pot-c[0];u0[i]+=r1[j]*v;u1[j]-=r0[i]*v}
      return[u0,u1]}
    const A=n.acts.length,p=n.pl,sg=new Float64Array(NBP*A),tmp=new Array(A);
    for(let b=0;b<NBP;b++){strat(n,b,tmp);for(let a=0;a<A;a++)sg[b*A+a]=tmp[a]}
    const up=new Float64Array(NBP),uo=new Float64Array(NBP),cu=[];
    for(let a=0;a<A;a++){const rr=new Float64Array(NBP),rp=p===0?r0:r1;for(let b=0;b<NBP;b++)rr[b]=rp[b]*sg[b*A+a];
      const u=p===0?walk(n.kids[a],rr,r1,w):walk(n.kids[a],r0,rr,w);cu.push(u[p]);
      for(let b=0;b<NBP;b++){up[b]+=sg[b*A+a]*u[p][b];uo[b]+=u[1-p][b]}}
    const rp=p===0?r0:r1;
    for(let b=0;b<NBP;b++)for(let a=0;a<A;a++){const k=b*A+a;n.R[k]=Math.max(0,n.R[k]+cu[a][b]-up[b]);n.S[k]+=w*rp[b]*sg[k]}
    return p===0?[up,uo]:[uo,up];
  }
  const u=new Float64Array(NBP).fill(1/NBP);
  for(let t=1;t<=ITERS;t++)walk(root,u,u,t);
  for(const k in N){const n=N[k],A=n.acts.length;n.avg=[];for(let b=0;b<NBP;b++){let s=0;for(let a=0;a<A;a++)s+=n.S[b*A+a];n.avg.push(n.acts.map((_,a)=>s>0?n.S[b*A+a]/s:1/A))}}
  PRE.iters=ITERS;PRE.ready=true;
}
const PANAME={f:'retirarse',c:'pagar',k:'pasar',l:'completar (limp)',r:'subir',j:'all-in','3':'3-bet a 9 bb'};
function preDecide(v,R){
  const jam=v.cur>=STACK*0.5,sb=v.pos===0;let path;
  if(sb)path=v.raises===0?'':v.raises===1?(jam?'lj':'lr'):jam?'rj':'r3';
  else path=v.raises===0?'l':v.raises===1?(jam?'j':'r'):'r3j';
  if(sb&&v.raises>=3)path='rj';
  const n=PRE.nodes[path];if(!n)return null;
  const b=preB(v.hole[0],v.hole[1]),pr=n.avg[b];let u=R(),k=0;for(;k<pr.length-1;k++){u-=pr[k];if(u<0)break}
  const a=n.acts[k],hn=clsName(cls(v.hole[0],v.hole[1])),why=`Solver preflop heads-up: ${hn} está en el grupo ${b+1}/${NBP}. Elijo ${PANAME[a]} (${Math.round(pr[k]*100)}% de las veces aquí)`,strat='GTO preflop (solver HU)';
  if(a==='f')return{a:v.toCall>0?'f':'k',why,strat};if(a==='c'||a==='l'||a==='k')return{a:v.toCall>0?'c':'k',why,strat};
  const to=a==='j'?v.myBet+v.stack:a==='3'?9*BB:path==='l'?4*BB:2.5*BB;
  return{a:'r',to:Math.round(to),why,strat};
}
