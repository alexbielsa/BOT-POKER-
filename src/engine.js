// ===== Motor NL Hold'em 6-max (fichas ficticias) =====
const RK='23456789TJQKA', SU=['♠','♥','♦','♣'];
const BB=2, STACK=200, POS=['BTN','SB','BB','UTG','HJ','CO'];
const CATS=['Carta alta','Pareja','Doble pareja','Trío','Escalera','Color','Full','Póker','Escalera de color'];
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(a,b){let h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b)^Math.imul((b|0)+0x632be5ab,0xc2b2ae35);h^=h>>>16;h=Math.imul(h,0x45d9f3b);h^=h>>>16;return h>>>0}
const cardStr=c=>RK[c>>2]+SU[c&3];

// Evaluador de 5 a 7 cartas: categoría en bits 20+, desempates en nibbles
const RC=new Int8Array(13),SC=new Int8Array(4),SM=new Int32Array(4);
function top(m,n){let v=0;for(let r=12;r>=0&&n>0;r--)if(m>>r&1){v=v<<4|r;n--}while(n-->0)v<<=4;return v}
function hiEx(m){for(let r=12;r>=0;r--)if(m>>r&1)return r;return 0}
function sh(m){const x=(m<<1)|((m>>12)&1);for(let h=13;h>=4;h--)if(((x>>(h-4))&31)===31)return h-1;return -1}
function ev(cs){
  RC.fill(0);SC.fill(0);SM.fill(0);let rm=0;
  for(let i=0;i<cs.length;i++){const c=cs[i],r=c>>2,s=c&3;RC[r]++;SC[s]++;SM[s]|=1<<r;rm|=1<<r}
  for(let s=0;s<4;s++)if(SC[s]>=5){const h=sh(SM[s]);return h>=0?(8<<20)|h:(5<<20)|top(SM[s],5)}
  let q=-1,t1=-1,t2=-1,p1=-1,p2=-1;
  for(let r=12;r>=0;r--){const n=RC[r];if(n===4)q=r;else if(n===3){if(t1<0)t1=r;else if(t2<0)t2=r}else if(n===2){if(p1<0)p1=r;else if(p2<0)p2=r}}
  if(q>=0)return(7<<20)|(q<<4)|hiEx(rm&~(1<<q));
  if(t1>=0&&(t2>=0||p1>=0))return(6<<20)|(t1<<4)|Math.max(t2,p1);
  const h=sh(rm);if(h>=0)return(4<<20)|h;
  if(t1>=0)return(3<<20)|(t1<<8)|top(rm&~(1<<t1),2);
  if(p1>=0&&p2>=0)return(2<<20)|(p1<<8)|(p2<<4)|hiEx(rm&~(1<<p1)&~(1<<p2));
  if(p1>=0)return(1<<20)|(p1<<12)|top(rm&~(1<<p1),3);
  return top(rm,5);
}

// 169 manos iniciales: clase en rejilla 13x13 (fila>col = suited)
function cls(a,b){const x=a>>2,y=b>>2,hi=Math.max(x,y),lo=Math.min(x,y);if(hi===lo)return hi*13+hi;return(a&3)===(b&3)?hi*13+lo:lo*13+hi}
function clsName(i){const r=(i/13)|0,c=i%13;if(r===c)return RK[r]+RK[r];return r>c?RK[r]+RK[c]+'s':RK[c]+RK[r]+'o'}
const combos=i=>{const r=(i/13)|0,c=i%13;return r===c?6:r>c?4:12};

const STAMP=new Int32Array(52);let STP=0;const H7=[0,0,0,0,0,0,0];
const ORD=[],CUM=new Float64Array(169),HPCT=new Float64Array(169);
function sampleTop(pct,R,s,out,o){
  if(pct<1)for(let t=0;t<12;t++){
    const u=R()*pct*1326;let j=0;while(j<168&&CUM[j]<u)j++;
    const c=ORD[j],r=(c/13)|0,k=c%13,s1=(R()*4)|0;let s2=(R()*3)|0;if(s2>=s1)s2++;
    let a,b;if(r===k){a=r*4+s1;b=r*4+s2}else if(r>k){a=r*4+s1;b=k*4+s1}else{a=k*4+s1;b=r*4+s2}
    if(STAMP[a]!==s&&STAMP[b]!==s){out[o]=a;out[o+1]=b;return}
  }
  let a,b;do a=(R()*52)|0;while(STAMP[a]===s);do b=(R()*52)|0;while(STAMP[b]===s||b===a);out[o]=a;out[o+1]=b;
}
// Equidad Monte Carlo contra rivales con rango "top X%"
function equity(hole,board,ranges,iters,R){
  let tot=0;const nb=board.length,no=ranges.length,oh=new Array(no*2),bd=new Array(5);
  for(let it=0;it<iters;it++){
    const s=++STP;STAMP[hole[0]]=s;STAMP[hole[1]]=s;
    for(let i=0;i<nb;i++){STAMP[board[i]]=s;bd[i]=board[i]}
    for(let o=0;o<no;o++){sampleTop(Math.min(1,ranges[o]),R,s,oh,o*2);STAMP[oh[o*2]]=s;STAMP[oh[o*2+1]]=s}
    for(let i=nb;i<5;i++){let c;do c=(R()*52)|0;while(STAMP[c]===s);STAMP[c]=s;bd[i]=c}
    H7[0]=hole[0];H7[1]=hole[1];for(let i=0;i<5;i++)H7[2+i]=bd[i];
    const me=ev(H7);let ties=0,lose=false;
    for(let o=0;o<no;o++){H7[0]=oh[o*2];H7[1]=oh[o*2+1];const v=ev(H7);if(v>me){lose=true;break}if(v===me)ties++}
    if(!lose)tot+=1/(ties+1);
  }
  return tot/iters;
}
(function(){ // ranking preflop: equidad contra 1 y contra 3 manos aleatorias
  for(let i=0;i<169;i++){ORD.push(i);CUM[i]=1326}
  const R=mulberry(20261209),E=new Float64Array(169);
  for(let i=0;i<169;i++){const r=(i/13)|0,k=i%13;let a,b;if(r===k){a=r*4;b=r*4+1}else if(r>k){a=r*4;b=k*4}else{a=k*4;b=r*4+1}E[i]=equity([a,b],[],[1],1500,R)+equity([a,b],[],[1,1,1],1000,R)}
  ORD.sort((x,y)=>E[y]-E[x]);let cum=0;
  ORD.forEach((c,j)=>{HPCT[c]=(cum+combos(c)/2)/1326;cum+=combos(c);CUM[j]=cum});
})();

// Fuerza rápida para los bots rivales (sin Monte Carlo)
function quick(hole,board){
  const all=hole.concat(board),v=ev(all),cat=v>>20,bc=ev(board)>>20;
  let st=0;
  if(cat>=4)st=bc>=cat?1:4;
  else if(cat===3)st=bc===3?1:3.2;
  else if(cat===2)st=bc>=1?2:3;
  else if(cat===1){const p=(v>>12)&15,bm=Math.max(...board.map(c=>c>>2));const onBoard=board.filter(c=>c>>2===p).length>=2;st=onBoard?0.4:p>=bm?2:1}
  let draw=0;
  if(board.length<5){
    const sc=[0,0,0,0];all.forEach(c=>sc[c&3]++);
    if(hole.some(c=>sc[c&3]===4))draw=0.9;
    let m=0;all.forEach(c=>m|=1<<(c>>2));const x=(m<<1)|((m>>12)&1);
    for(let lo=1;lo<=9;lo++)if(((x>>lo)&15)===15){draw=Math.max(draw,0.7);break}
  }
  return st+draw;
}

// ===== Estilos rivales =====
const STYLES={
  roca:{name:'Roca',desc:'Tight-pasivo: pocas manos, casi nunca farolea',vpip:.12,pfr:.07,aggr:.3,bluff:.02,callMin:2},
  maniaco:{name:'Maníaco',desc:'Loose-agresivo: sube muchísimo y farolea a menudo',vpip:.5,pfr:.38,aggr:.85,bluff:.32,callMin:1},
  calling:{name:'Calling station',desc:'Paga casi todo, rara vez sube',vpip:.55,pfr:.05,aggr:.15,bluff:.02,callMin:0.4},
  reg:{name:'Regular TAG',desc:'Tight-agresivo, el rival más sólido',vpip:.22,pfr:.18,aggr:.65,bluff:.12,callMin:1.5},
  clon:{name:'Clon de equidad',desc:'Copia del bot v1: rangos + equidad Monte Carlo, el rival más duro',clone:true},
  novato:{name:'Novato',desc:'Juega demasiadas manos y decide casi al azar',vpip:.4,pfr:.12,aggr:.4,bluff:.15,callMin:0.8}
};
function styleBot(o){return{style:o,decide(v,R){
  const toCall=v.toCall,pot=v.pot,raise=to=>({a:'r',to:Math.round(to)});
  if(v.street===0){
    const p=HPCT[cls(v.hole[0],v.hole[1])];
    if(v.raises===0){
      if(p<=o.pfr)return raise(3*BB+v.limpers*BB);
      if(p<=o.vpip||toCall===0)return toCall===0?{a:'k'}:{a:'c'};
      return{a:'f'};
    }
    if(v.raises===1){
      if(p<=o.pfr*0.3)return raise(v.cur*3);
      if(p<=o.vpip*0.6||(toCall<=BB&&p<=o.vpip))return{a:'c'};
      return{a:'f'};
    }
    if(p<=0.03)return raise(v.myBet+v.stack);
    if(p<=Math.max(o.vpip*0.15,0.04)&&toCall<=v.stack*0.3)return{a:'c'};
    return{a:'f'};
  }
  const e=quick(v.hole,v.board);
  if(toCall===0){
    if(e>=2&&R()<o.aggr)return raise(pot*(0.5+R()*0.3));
    if(R()<o.bluff)return raise(pot*0.5);
    return{a:'k'};
  }
  const need=o.callMin+Math.min(2,toCall/pot)*1.1;
  if(e>=3&&R()<o.aggr*0.6)return raise(v.cur*2.8);
  if(e>=need)return{a:'c'};
  if(R()<o.bluff*0.25)return raise(v.cur*2.5);
  return{a:'f'};
}}}

// ===== Tu bot: rangos por posición + equidad Monte Carlo + modelado de rivales =====
const DEF={tight:0.9,aggr:0.6,bluff:0.3,size:0.55,iters:250,model:true,solver:true,exploit:0.5};
const OPEN={3:.15,4:.19,5:.27,0:.45,1:.38,2:.12};
function pct(x){return Math.round(x*100)+'%'}
function smartBot(P){const inner=smartInner(P);return{decide(v,R){const d=inner(v,R);if(!d.strat)d.strat=v.street===0?'Rangos preflop':'Equidad + odds (multiway)';return d}}}
function smartInner(P){return function(v,R){
  if(v.n===2&&v.street===0&&typeof PRE!=='undefined'&&PRE.ready&&P.solver){const d=preDecide(v,R);if(d)return d}
  const hn=clsName(cls(v.hole[0],v.hole[1])),p=HPCT[cls(v.hole[0],v.hole[1])],pos=POS[v.pos];
  const raise=(to,why)=>{to=Math.round(to);if(to>=v.myBet+v.stack*0.6)to=v.myBet+v.stack;return{a:'r',to,why}};
  const toCall=v.toCall;
  if(v.street===0){
    const inPos=v.pos===0||v.pos===5;
    if(v.raises===0){
      const rng=OPEN[v.pos]*P.tight*Math.max(0.55,1-0.15*v.limpers);
      if(p<=rng)return raise((v.pos===1?3:v.pos===2?4:2.5)*BB+v.limpers*BB,`${hn} está en el top ${pct(p)}: abro desde ${pos} (rango ${pct(rng)})`);
      if(toCall===0)return{a:'k',why:`${hn} fuera de mi rango en ${pos}: paso gratis`};
      if(v.pos===1&&v.limpers===0&&p<=0.6*P.tight)return{a:'c',why:`Completo la ciega pequeña con ${hn}`};
      return{a:'f',why:`${hn} (top ${pct(p)}) fuera del rango de ${pos} (${pct(rng)})`};
    }
    if(v.raises===1){
      const opp=v.opps.find(o=>o.pr);let wide=1;
      if(P.model&&opp&&opp.st.h>=40&&opp.st.pr/opp.st.h>0.25)wide=1.45;
      const v3=0.045*P.tight*(0.7+P.aggr*0.6)*wide;
      if(p<=v3)return raise(v.cur*(inPos?3:3.7),`3-bet de valor con ${hn} (top ${pct(p)})`);
      if(p>0.18&&p<0.35&&inPos&&R()<P.bluff*1.2)return raise(v.cur*3,`3-bet de farol en posición con ${hn}`);
      const callR=(v.pos===2?0.32:inPos?0.13:0.09)*P.tight*wide;
      if(p<=callR&&toCall<=v.stack*0.15)return{a:'c',why:`Pago con ${hn}: dentro de mi rango de call (${pct(callR)})`};
      return{a:'f',why:`${hn} no defiende contra una subida desde ${pos}`};
    }
    if(p<=0.025*P.tight+0.005)return raise(toCall>=v.stack*0.3?v.myBet+v.stack:v.cur*2.3,`${hn} es premium: vuelvo a subir`);
    if(p<=0.06&&toCall<=v.stack*0.12)return{a:'c',why:`Pago el 3-bet con ${hn}`};
    return{a:'f',why:`${hn} no aguanta tantas subidas`};
  }
  // Postflop: rango estimado de cada rival
  const ranges=v.opps.map(o=>{
    if(!P.model)return o.pr?0.18:0.35;
    const h=o.st.h;if(h<40)return o.pr?0.2:0.4;
    return o.pr?Math.max(0.05,o.st.pr/h):Math.max(0.1,o.st.vp/h);
  });
  const eq=equity(v.hole,v.board,ranges,P.iters,R);
  const nO=v.opps.length,E=pct(eq),pot=v.pot;
  if(P.solver&&nO===1&&typeof SOLVER!=='undefined'&&SOLVER.ready){const d=solverDecide(v,eq,P,R);if(d)return d}
  if(toCall===0){
    const need=0.6+0.05*(nO-1);
    if(eq>=need)return raise(pot*P.size*(eq>0.85?1.15:1),`Equidad ${E} contra ${nO} rival${nO>1?'es':''}: apuesto por valor`);
    if(v.preRaiser&&v.street===1&&nO<=2&&eq>0.3&&R()<0.35+0.45*P.aggr)return raise(pot*0.45,`C-bet: fui el agresor preflop (equidad ${E})`);
    if(nO===1&&v.street>=2&&eq<0.35&&R()<P.bluff)return raise(pot*0.6,`Farol: el rival solo tiene ${pct(ranges[0])} de manos y equidad ${E}`);
    return{a:'k',why:`Equidad ${E}: paso`};
  }
  const odds=toCall/(pot+toCall),adj=eq*(1-0.15*Math.min(1,toCall/pot));
  if(adj>=0.75&&R()<0.4+0.6*P.aggr)return raise(v.cur+(pot+toCall)*P.size,`Equidad ${E} muy alta: subo`);
  if(adj>=odds+0.03)return{a:'c',why:`Equidad ${pct(adj)} supera las odds del bote (${pct(odds)}): pago`};
  if(nO===1&&v.street<3&&eq>0.25&&R()<P.bluff*0.5)return raise(v.cur*2.6,`Semifarol con ${E} de equidad`);
  return{a:'f',why:`Equidad ${pct(adj)} por debajo de las odds (${pct(odds)}): me retiro`};
}}

// ===== Una mano completa =====
function newStats(){return{h:0,vp:0,pr:0,agg:0,cal:0,sd:0,sdw:0,net:0}}
function playHand(T,hi,rec){
  const n=T.players.length,R=mulberry(hash(T.seed,hi)),BR=mulberry(hash(T.seed^0x5bd1e995,hi));
  const deck=[];for(let i=0;i<52;i++)deck.push(i);
  for(let i=51;i>0;i--){const j=(R()*(i+1))|0,t=deck[i];deck[i]=deck[j];deck[j]=t}
  let dp=0,pot=0;const btn=hi%n,board=[],evs=[];
  const P=T.players.map((p,i)=>({i,p,stack:STACK,bet:0,tot:0,folded:false,allin:false,hole:null,pos:(i-btn+n)%n,vp:false,pr:false,act:''}));
  for(const x of P)x.hole=[deck[dp++],deck[dp++]];
  const put=(x,a)=>{a=Math.min(a,x.stack);x.stack-=a;x.bet+=a;x.tot+=a;pot+=a;if(x.stack===0)x.allin=true;return a};
  const snap=()=>({board:board.slice(),pot,pl:P.map(x=>({stack:x.stack,bet:x.bet,folded:x.folded,act:x.act}))});
  const log=(who,txt,why,show,strat)=>{if(rec)evs.push({who,txt,why,show,strat,snap:snap()})};
  const inHand=()=>P.filter(x=>!x.folded);
  if(rec||T.keepEvs)T._evs=evs;
  if(n===2){put(P.find(x=>x.pos===0),BB/2);put(P.find(x=>x.pos===1),BB)}else{put(P.find(x=>x.pos===1),BB/2);put(P.find(x=>x.pos===2),BB)}
  log(-1,`Nueva mano #${hi+1}. Botón: ${T.players[btn].name}`);
  let preRaiser=null,lastAgg=null;
  function round(street){
    let cur=Math.max(...P.map(x=>x.bet)),minR=BB,raises=0,aggr=null,k=0,guard=0;
    const start=n===2?(street===0?0:1):(street===0?3:1),order=P.slice().sort((a,b)=>((a.pos-start+n)%n)-((b.pos-start+n)%n)),acted=new Set();
    while(guard++<400){
      if(inHand().length<2)break;
      const can=order.filter(x=>!x.folded&&!x.allin);
      if(can.every(x=>acted.has(x)&&x.bet===cur))break;
      if(can.length===1&&can[0].bet>=cur)break;
      const x=order[k++%n];
      if(x.folded||x.allin||(acted.has(x)&&x.bet===cur))continue;
      const toCall=cur-x.bet;
      const view={n,hole:x.hole,board,street,pot,toCall,cur,myBet:x.bet,stack:x.stack,minTo:cur+minR,pos:x.pos,raises,
        limpers:street===0&&raises===0?P.filter(o=>o.vp&&!o.pr).length:0,preRaiser:preRaiser===x,lastAgg:lastAgg===x,
        opps:P.filter(o=>o!==x&&!o.folded).map(o=>({st:o.p.st,pr:o.pr,allin:o.allin,pos:o.pos}))};
      let d;try{d=x.p.bot.decide(view,BR)||{a:'f'}}catch(e){if(e&&e.need)throw e;d={a:'f'}}
      let a=d.a,to=d.to|0;
      if(a==='k'&&toCall>0)a='f';
      if(a==='c'&&toCall===0)a='k';
      if(a==='r'){const maxTo=x.bet+x.stack;if(maxTo<=cur)a=toCall>0?'c':'k';else{to=Math.max(to,cur+minR);if(to>maxTo)to=maxTo}}
      const nm=x.p.name;if(d.strat&&street>0)x.strat=d.strat;const sg=d.strat;
      if(a==='f'){x.folded=true;x.act='Se retira';log(x.i,`${nm} se retira`,d.why,null,sg)}
      else if(a==='k'){x.act='Pasa';log(x.i,`${nm} pasa`,d.why,null,sg)}
      else if(a==='c'){put(x,toCall);if(street===0)x.vp=true;else x.p.st.cal++;x.act=x.allin?'All-in':'Paga';log(x.i,`${nm} paga ${toCall}${x.allin?' (all-in)':''}`,d.why,null,sg)}
      else{put(x,to-x.bet);if(to-cur>=minR)minR=to-cur;cur=to;raises++;acted.clear();aggr=x;
        if(street===0){x.vp=x.pr=true}else x.p.st.agg++;
        x.act=x.allin?'All-in':raises===1&&street>0?'Apuesta':'Sube';log(x.i,`${nm} ${x.allin?'va all-in a':street>0&&raises===1?'apuesta':'sube a'} ${to}`,d.why,null,sg)}
      acted.add(x);
    }
    for(const x of P){x.bet=0;if(!x.folded&&!x.allin)x.act=''}
    return aggr;
  }
  const SN=['Preflop','Flop','Turn','River'];
  for(let s=0;s<4;s++){
    if(inHand().length<2)break;
    if(s===1)board.push(deck[dp++],deck[dp++],deck[dp++]);else if(s>1)board.push(deck[dp++]);
    if(s>0)log(-1,`${SN[s]}: ${board.map(cardStr).join(' ')}`);
    if(s===0||P.filter(x=>!x.folded&&!x.allin).length>=2){const ag=round(s);if(s===0)preRaiser=ag;lastAgg=ag}
  }
  const live=inHand(),won=new Map();
  if(live.length===1){live[0].stack+=pot;won.set(live[0],pot);log(live[0].i,`${live[0].p.name} se lleva ${pot} sin enseñar`)}
  else{
    while(board.length<5)board.push(deck[dp++]);
    const sc=new Map(live.map(x=>[x,ev(x.hole.concat(board))]));
    const lv=[...new Set(P.map(x=>x.tot).filter(v=>v>0))].sort((a,b)=>a-b);let prev=0;
    for(const L of lv){
      let amt=0;for(const x of P)amt+=Math.min(x.tot,L)-Math.min(x.tot,prev);
      let el=live.filter(x=>x.tot>=L);if(!el.length)el=[live.reduce((a,b)=>a.tot>=b.tot?a:b)];
      const best=Math.max(...el.map(x=>sc.get(x))),w=el.filter(x=>sc.get(x)===best).sort((a,b)=>((a.pos+n-1)%n)-((b.pos+n-1)%n));
      const sh_=Math.floor(amt/w.length);let rem=amt-sh_*w.length;
      for(const x of w){const g=sh_+(rem>0?1:0);if(rem>0)rem--;x.stack+=g;won.set(x,(won.get(x)||0)+g)}
      prev=L;
    }
    for(const x of live){x.p.st.sd++;if(won.has(x))x.p.st.sdw++}
    if(rec){const show={};live.forEach(x=>show[x.i]=CATS[sc.get(x)>>20]);
      const ws=[...won.keys()];log(ws[0].i,`Showdown: ${ws.map(x=>`${x.p.name} gana ${won.get(x)} con ${CATS[sc.get(x)>>20].toLowerCase()}`).join(', ')}`,null,show)}
  }
  const net=P.map(x=>x.stack-STACK);
  P.forEach((x,i)=>{const s=x.p.st;s.h++;if(x.vp)s.vp++;if(x.pr)s.pr++;s.net+=net[i]});
  return{net,evs,hole:P.map(x=>x.hole),board,btn,strat:P.map(x=>x.strat||null)};
}
//EXPORT {ev,equity,HPCT,clsName,cls,ORD,STYLES,styleBot,smartBot,DEF,playHand,newStats,CATS,cardStr,mulberry};
