
// ===== Interfaz =====
const $=id=>document.getElementById(id);
const nf=(x,d=1)=>(x>0?'+':'')+x.toLocaleString('es-ES',{maximumFractionDigits:d,minimumFractionDigits:d});
const cls_=x=>x>0?'pos':x<0?'neg':'';
const KEY='mesa-bots-v1';
let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
const P=Object.assign({},DEF,saved.P||{});
let rivals=Array.isArray(saved.rivals)&&saved.rivals.length===5?saved.rivals:['roca','maniaco','calling','reg','novato'];
function save(){try{localStorage.setItem(KEY,JSON.stringify({P,rivals,sess:{nH:$('nH').value,nD:$('nD').value,lim:$('lim').value,seed:$('seed').value}}))}catch(e){}}
if(saved.sess)for(const k of['nH','nD','lim','seed'])if(saved.sess[k])$(k).value=saved.sess[k];
function mkPlayers(params){
  const seen={};
  return[{name:'Tu bot',style:'Solver + rangos + desvíos',bot:smartBot(params),st:newStats()}].concat(rivals.map(k=>{
    const s=STYLES[k];seen[k]=(seen[k]||0)+1;const nm=s.name+(rivals.filter(r=>r===k).length>1?' '+seen[k]:'');
    return{name:nm,style:s.desc,bot:s.clone?smartBot({...DEF,solver:false}):styleBot(s),st:newStats()}}));
}
function runChunks(total,step,prog,done){
  let i=0;const tick=()=>{const t0=performance.now();while(i<total&&performance.now()-t0<28)step(i++);prog(i/total);if(i<total)setTimeout(tick,0);else done()};tick();
}
let busy=false;const lock=b=>{busy=b;['bRun','bOpt'].forEach(id=>$(id).disabled=b)};

// ----- Mesa en vivo -----
const SEATS={wide:[[50,86],[13,70],[13,27],[50,10],[87,27],[87,70]],narrow:[[50,85],[16,67],[16,31],[50,10],[84,31],[84,67]]};
const mq=matchMedia('(max-width:600px)');
let liveT=null,live={hi:Math.floor(Math.random()*6),evs:[],k:0,res:null},timer=null,auto=true;
const cardH=(c,big)=>`<div class="cd${(c&3)===1||(c&3)===2?' r':''}">${cardStr(c)}</div>`;
function buildSeats(){
  const t=$('tbl');t.querySelectorAll('.seat,.chip,.dealer').forEach(e=>e.remove());
  const L=mq.matches?SEATS.narrow:SEATS.wide;
  L.forEach(([x,y],i)=>{
    t.insertAdjacentHTML('beforeend',`<div class="seat${i===0?' me':''}" id="s${i}" style="left:${x}%;top:${y}%"><div class="cards"></div><div class="plate"><b></b><span></span></div><div class="act"></div></div>`);
    const cx=50+(x-50)*0.55,cy=47+(y-47)*0.52;
    t.insertAdjacentHTML('beforeend',`<div class="chip" id="c${i}" style="left:${cx}%;top:${cy}%"></div>`);
  });
  t.insertAdjacentHTML('beforeend','<div class="dealer" id="dl">D</div>');
  if(live.evs.length)render(live.evs[Math.max(0,live.k-1)]);
}
function render(e){
  if(!e||!liveT)return;const s=e.snap,L=mq.matches?SEATS.narrow:SEATS.wide,last=live.k>=live.evs.length;
  $('board').innerHTML=s.board.map(c=>cardH(c)).join('');
  $('pot').textContent='Bote '+s.pot;
  s.pl.forEach((p,i)=>{
    const el=$('s'+i);if(!el)return;const pl=liveT.players[i];
    el.className='seat'+(i===0?' me':'')+(p.folded?' out':'')+(e.who===i?' turn':'');
    const showUp=i===0||(e.show&&e.show[i]);
    el.querySelector('.cards').innerHTML=p.folded&&i!==0?'':showUp?live.res.hole[i].map(c=>cardH(c)).join(''):'<div class="cd bk"></div><div class="cd bk"></div>';
    el.querySelector('b').textContent=pl.name;
    el.querySelector('span').textContent=p.stack;
    const a=el.querySelector('.act');a.className='act'+(e.show&&e.show[i]?' hn':'');
    a.textContent=e.show&&e.show[i]?e.show[i]:(p.act||'');
    $('c'+i).innerHTML=p.bet>0?`<i></i>${p.bet}`:'';
  });
  const b=L[live.res.btn],dl=$('dl'),sx=mq.matches?17:14;dl.style.left=(b[0]+(b[0]>50?-sx:sx))+'%';dl.style.top=(b[1]+(b[1]>50?4:6))+'%';
  if(e.who===0&&e.why)$('why').textContent=e.why;
  if(e.who===0&&e.strat){const st=$('strat');st.textContent=e.strat;st.className='strat'+(e.strat.startsWith('Explotar')?' x':'')}
  if(last){const n=live.res.net[0];$('why').textContent=`Mano terminada: tu bot ${n>0?'gana':n<0?'pierde':'empata'} ${Math.abs(n)} fichas (${nf(n/BB)} bb).`}
}
function step(){
  const e=live.evs[live.k];if(!e)return;live.k++;render(e);
  $('log').insertAdjacentHTML('afterbegin',`<li${e.who===0?' class="me"':''}></li>`);$('log').firstChild.textContent=e.txt;
  while($('log').children.length>30)$('log').lastChild.remove();
  const sp=+$('spd').value;
  if(live.k<live.evs.length)timer=setTimeout(step,sp);
  else{liveTotals();if(auto)timer=setTimeout(newHand,sp*3)}
}
function liveTotals(){
  const st=liveT.players[0].st,h=live.res.hole[0],ci=cls(h[0],h[1]);
  $('mine').innerHTML=`<div class="cards">${h.map(c=>cardH(c)).join('')}</div><div><b>${clsName(ci)}</b>, top ${Math.round(HPCT[ci]*100)}% de manos<br><span class="${cls_(st.net)}">${nf(st.net/BB)} bb</span> en ${st.h} manos en vivo</div>`;
}
function newHand(){
  clearTimeout(timer);
  if(!liveT)liveT={players:mkPlayers(P),seed:(Math.random()*1e9)|0};
  live.res=playHand(liveT,live.hi++,true);live.evs=live.res.evs;live.k=0;
  const h=live.res.hole[0],ci=cls(h[0],h[1]);
  $('mine').innerHTML=`<div class="cards">${h.map(c=>cardH(c)).join('')}</div><div><b>${clsName(ci)}</b>, top ${Math.round(HPCT[ci]*100)}% de manos</div>`;
  $('why').textContent='Esperando su turno…';$('strat').textContent='Rangos preflop';$('strat').className='strat';step();
}
$('bNew').onclick=()=>{auto=false;$('bAuto').textContent='Automático';newHand()};
$('bAuto').onclick=()=>{auto=!auto;$('bAuto').textContent=auto?'Pausar':'Automático';if(auto&&live.k>=live.evs.length)newHand()};
mq.addEventListener('change',buildSeats);

// ----- Rivales -----
function buildRivals(){
  $('rivals').innerHTML=rivals.map((k,i)=>`<label>Asiento ${i+2}<select id="rv${i}">${Object.keys(STYLES).map(s=>`<option value="${s}"${s===k?' selected':''}>${STYLES[s].name}</option>`).join('')}</select></label>`).join('');
  rivals.forEach((k,i)=>$('rv'+i).onchange=ev_=>{rivals[i]=ev_.target.value;save();liveT=null;newHand()});
}

// ----- Sesión -----
function runSession(){
  if(busy)return;lock(true);save();
  const N=Math.max(100,+$('nH').value|0),perDay=Math.max(10,+$('nD').value|0),lim=Math.max(0,+$('lim').value||0),seed=+$('seed').value|0;
  const T={players:mkPlayers(P),seed},n=T.players.length,cum=new Array(n).fill(0),every=Math.max(1,Math.ceil(N/400));
  const ser=T.players.map(()=>[[0,0]]),stops=[],days=[],by={};let played=0,day=-1,dayNet=0,stopped=false,sum=0,sq=0,skipped=0;
  runChunks(N,i=>{
    const d=Math.floor(i/perDay);
    if(d!==day){if(day>=0)days.push({net:dayNet,stopped});day=d;dayNet=0;stopped=false}
    if(stopped){skipped++;return}
    const r=playHand(T,i,false);played++;
    r.net.forEach((v,j)=>cum[j]+=v/BB);
    const a=r.net[0]/BB;dayNet+=a;sum+=a;sq+=a*a;const sk=r.strat[0]||'Sin jugar el flop';(by[sk]=by[sk]||[0,0])[0]++;by[sk][1]+=a;
    if(lim>0&&dayNet<=-lim){stopped=true;stops.push([played,cum[0],d+1])}
    if(played%every===0)cum.forEach((v,j)=>ser[j].push([played,v]));
  },f=>$('pg').style.width=f*100+'%',()=>{
    days.push({net:dayNet,stopped});
    if(played%every)cum.forEach((v,j)=>ser[j].push([played,v]));
    lastSess={T,ser,stops,days,played,skipped,sum,sq,N,perDay,lim,by};showSession();lock(false);
  });
}
let lastSess=null;
function showSession(){
  const S=lastSess,me=S.T.players[0].st,n=S.played,mean=S.sum/n,sd=Math.sqrt(Math.max(0,S.sq/n-mean*mean)),ci=1.96*sd/Math.sqrt(n)*100,bb100=mean*100;
  const worst=Math.min(...S.days.map(d=>d.net)),nStop=S.days.filter(d=>d.stopped).length;
  $('finding').textContent=`Tu bot ${bb100>=0?'gana':'pierde'} ${Math.abs(bb100).toLocaleString('es-ES',{maximumFractionDigits:1})} bb cada 100 manos en ${n.toLocaleString('es-ES')} manos`;
  const sig=Math.abs(bb100)>ci?'La diferencia con cero es estadísticamente clara.':'Con tan pocas manos el resultado aún cabe dentro de la suerte: sube el número de manos.';
  $('findNote').textContent=`Intervalo del 95%: ${nf(bb100-ci)} a ${nf(bb100+ci)} bb/100. ${sig}`;
  const F=[[nf(bb100),'bb/100 de tu bot',cls_(bb100)],[nf(me.net/BB,0),'bb ganadas en total',cls_(me.net)],[n.toLocaleString('es-ES'),`manos jugadas en ${S.days.length} días`,''],[nStop,`días cortados por el límite (${S.skipped.toLocaleString('es-ES')} manos sin jugar)`,nStop?'neg':''],[nf(worst,0),'bb en el peor día',cls_(worst)]];
  $('figs').innerHTML=F.map(f=>`<div><span class="fig-n ${f[2]}">${f[0]}</span><small>${f[1]}</small></div>`).join('');
  const rows=S.T.players.map((p,i)=>({p,i,b:p.st.net/BB/p.st.h*100})).sort((a,b)=>b.b-a.b);
  const pc=(a,b)=>b?Math.round(a/b*100)+'%':'–';
  $('stats').innerHTML='<thead><tr><th>Bot</th><th>bb/100</th><th>Total bb</th><th>VPIP</th><th>PFR</th><th>AF</th><th>W$SD</th></tr></thead><tbody>'+rows.map(({p,i,b})=>{const s=p.st;
    return`<tr class="${i===0?'me':''}"><td><b>${p.name}</b><small>${p.style}</small></td><td class="${cls_(b)}">${nf(b)}</td><td>${nf(s.net/BB,0)}</td><td>${pc(s.vp,s.h)}</td><td>${pc(s.pr,s.h)}</td><td>${(s.agg/Math.max(1,s.cal)).toLocaleString('es-ES',{maximumFractionDigits:1})}</td><td>${pc(s.sdw,s.sd)}</td></tr>`}).join('')+'</tbody>';
  const bs=Object.entries(S.by).sort((a,b)=>b[1][0]-a[1][0]);
  $('bystrat').innerHTML='<thead><tr><th>Estrategia</th><th>Manos</th><th>% manos</th><th>Total bb</th><th>bb/100</th></tr></thead><tbody>'+bs.map(([k,[h,t]])=>`<tr><td>${k}</td><td>${h.toLocaleString('es-ES')}</td><td>${Math.round(h/n*100)}%</td><td class="${cls_(t)}">${nf(t,0)}</td><td class="${cls_(t)}">${nf(t/h*100)}</td></tr>`).join('')+'</tbody>';
  drawChart();
}
const svg=$('chart');
function drawChart(){
  const S=lastSess;if(!S)return;const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
  const narrow=W<520,m={l:46,r:narrow?92:132,t:14,b:30},iw=W-m.l-m.r,ih=H-m.t-m.b;
  let lo=0,hi=0;S.ser.forEach(s=>s.forEach(p=>{lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1])}));
  const pad=(hi-lo)*0.06||10;lo-=pad;hi+=pad;
  const X=v=>m.l+v/Math.max(1,S.played)*iw,Y=v=>m.t+(hi-v)/(hi-lo)*ih;
  const raw=(hi-lo)/5,mag=10**Math.floor(Math.log10(raw)),stp=[1,2,5,10].map(k=>k*mag).find(k=>k>=raw);
  let g='';
  for(let v=Math.ceil(lo/stp)*stp;v<=hi;v+=stp){g+=`<line x1="${m.l}" x2="${m.l+iw}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" ${v===0?'stroke-width="2" stroke="var(--mute)"':''}/><text x="${m.l-6}" y="${Y(v)+4}" text-anchor="end">${Math.round(v).toLocaleString('es-ES')}</text>`}
  const xt=narrow?[0,S.played]:[0,S.played/2,S.played];
  xt.forEach((v,i)=>g+=`<text x="${X(v)}" y="${H-8}" text-anchor="${i===0?'start':i===xt.length-1?'end':'middle'}">${Math.round(v).toLocaleString('es-ES')}${i===xt.length-1?' manos':''}</text>`);
  const lab=[];
  S.ser.forEach((s,j)=>{if(j===0)return;g+=`<polyline fill="none" stroke="var(--mute)" stroke-opacity=".55" stroke-width="1.5" points="${s.map(p=>X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)).join(' ')}"/>`;lab.push([j,s[s.length-1][1]])});
  const s0=S.ser[0];g+=`<polyline fill="none" stroke="var(--red)" stroke-width="3" stroke-linejoin="round" points="${s0.map(p=>X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)).join(' ')}"/>`;
  S.stops.forEach(p=>g+=`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4.5" fill="var(--red)" stroke="var(--bg)" stroke-width="1.5"><title>Día ${p[2]}: límite alcanzado</title></circle>`);
  lab.push([0,s0[s0.length-1][1]]);
  const L=lab.map(([j,v])=>({j,y:Y(v),v})).sort((a,b)=>a.y-b.y);
  for(let i=1;i<L.length;i++)if(L[i].y-L[i-1].y<16)L[i].y=L[i-1].y+16;
  const over=L[L.length-1].y-(H-m.b);if(over>0)L.forEach(l=>l.y-=over);
  L.forEach(l=>{const nm=S.T.players[l.j].name,short=narrow?nm.split(' ')[0]:nm;
    g+=`<text x="${m.l+iw+8}" y="${l.y+4}" style="fill:${l.j===0?'var(--red)':'var(--mute)'};font-weight:${l.j===0?700:400}">${short} ${nf(l.v,0)}</text>`});
  svg.innerHTML=g;
}
const ro=new ResizeObserver(drawChart);ro.observe(svg);

// ----- Ajustes -----
const SL=[['tight','Amplitud de rangos preflop',0.6,1.6,0.05,v=>'x'+v.toFixed(2),'Multiplica los rangos de apertura y defensa. Menos de 1 es más tight.'],
  ['aggr','Agresividad',0,1,0.05,v=>Math.round(v*100)+'%','Frecuencia de subir con manos fuertes y de hacer c-bet.'],
  ['bluff','Frecuencia de farol',0,0.4,0.01,v=>Math.round(v*100)+'%','Probabilidad de farolear o semifarolear cuando la situación lo permite.'],
  ['size','Tamaño de apuesta',0.33,1.2,0.01,v=>Math.round(v*100)+'%','Apuesta por valor como porcentaje del bote.'],
  ['exploit','Desvío explotativo',0,1,0.05,v=>Math.round(v*100)+'%','Cuánto se aparta del solver cuando detecta un fallo del rival. 0% es GTO puro.'],
  ['iters','Precisión Monte Carlo',100,800,50,v=>v+'','Simulaciones por decisión. Más es más preciso y más lento.']];
function buildSliders(){
  $('sliders').innerHTML=SL.map(([k,l,a,b,s])=>`<div class="sl"><label for="p_${k}">${l}</label><output id="o_${k}"></output><input type="range" id="p_${k}" min="${a}" max="${b}" step="${s}" value="${P[k]}"><span>${SL.find(x=>x[0]===k)[6]}</span></div>`).join('');
  SL.forEach(([k,,,,,f])=>{const i=$('p_'+k),o=$('o_'+k);o.textContent=f(+i.value);i.oninput=()=>{P[k]=+i.value;o.textContent=f(P[k]);save()}});
  $('pModel').checked=P.model;$('pSolver').checked=P.solver;
}
$('pModel').onchange=e=>{P.model=e.target.checked;save()};
$('pSolver').onchange=e=>{P.solver=e.target.checked;save()};
$('bReset').onclick=()=>{Object.assign(P,DEF);buildSliders();save()};

// ----- Optimizador -----
let bestP=null;
function optimize(){
  if(busy)return;lock(true);
  const H=Math.max(200,+$('oH').value|0),K=Math.max(2,Math.min(30,+$('oN').value|0)),seed=(+$('seed').value|0)+777,R=mulberry(seed);
  const cl=(v,a,b)=>Math.min(b,Math.max(a,v));
  const C=[{...P,tag:'Tus ajustes actuales'}];
  for(let k=1;k<K;k++)C.push({...P,tight:+cl(P.tight+(R()-0.5)*0.6,0.6,1.6).toFixed(2),aggr:+cl(P.aggr+(R()-0.5)*0.6,0,1).toFixed(2),bluff:+cl(P.bluff+(R()-0.5)*0.16,0,0.4).toFixed(2),size:+cl(P.size+(R()-0.5)*0.5,0.33,1.2).toFixed(2),exploit:+cl(P.exploit+(R()-0.5)*0.8,0,1).toFixed(2),tag:'Variante '+k});
  const res=C.map(()=>({sum:0,sq:0,o:new Float64Array(H)}));let T=null;
  runChunks(K*H,i=>{
    const c=Math.floor(i/H),h=i%H;
    if(h===0)T={players:mkPlayers(C[c]),seed};
    const a=playHand(T,h,false).net[0]/BB;res[c].sum+=a;res[c].sq+=a*a;res[c].o[h]=a;
  },f=>$('pg2').style.width=f*100+'%',()=>{
    const out=C.map((p,i)=>{const m=res[i].sum/H,sd=Math.sqrt(Math.max(0,res[i].sq/H-m*m));let ds=0,dq=0;for(let h=0;h<H;h++){const x=res[i].o[h]-res[0].o[h];ds+=x;dq+=x*x}const dm=ds/H;return{p,b:m*100,ci:1.96*sd/Math.sqrt(H)*100,d:dm*100,dci:1.96*Math.sqrt(Math.max(0,dq/H-dm*dm))/Math.sqrt(H)*100}}).sort((a,b)=>b.b-a.b);
    const base=out.find(o=>o.p.tag==='Tus ajustes actuales');bestP=out[0].p;
    $('opt').innerHTML='<thead><tr><th>Ajuste</th><th>Rangos</th><th>Agres.</th><th>Farol</th><th>Tamaño</th><th>Desvío</th><th>bb/100</th><th>vs actual</th></tr></thead><tbody>'+out.map((o,i)=>`<tr class="${i===0?'best':''} ${o.p.tag==='Tus ajustes actuales'?'me':''}"><td>${o.p.tag}</td><td>x${o.p.tight.toFixed(2)}</td><td>${Math.round(o.p.aggr*100)}%</td><td>${Math.round(o.p.bluff*100)}%</td><td>${Math.round(o.p.size*100)}%</td><td>${Math.round(o.p.exploit*100)}%</td><td class="${cls_(o.b)}">${nf(o.b)} <small>±${o.ci.toFixed(0)}</small></td><td>${o.p.tag==='Tus ajustes actuales'?'–':nf(o.d)+' <small>±'+o.dci.toFixed(1)+'</small>'}</td></tr>`).join('')+'</tbody>';
    const g=out[0];
    $('optNote').textContent=g===base?'Tus ajustes actuales ya son los mejores de esta tanda.':`La mejor variante mejora ${g.d.toFixed(1)} bb/100 frente a tus ajustes, con un margen de ±${g.dci.toFixed(1)} (diferencia mano a mano con las mismas cartas). ${g.d>g.dci?'Es una mejora clara.':'La mejora cabe dentro del margen: puede ser suerte. Repite con más manos antes de fiarte.'}`;
    $('bApply').disabled=out[0]===base;lock(false);
  });
}
$('bOpt').onclick=optimize;
$('bApply').onclick=()=>{if(!bestP)return;for(const k of['tight','aggr','bluff','size','exploit'])P[k]=bestP[k];buildSliders();save();$('bApply').disabled=true;$('optNote').textContent='Variante aplicada. Simula una sesión para comprobarla con otras cartas.'};
$('bRun').onclick=runSession;
['nH','nD','lim','seed'].forEach(id=>$(id).onchange=save);

function drawSolver(){
  $('svIt').textContent=SOLVER.iters.toLocaleString('es-ES');
  const col=(id,path,C)=>{$(id).innerHTML=SOLVER.nodes[path].avg.map((p,b)=>`<div title="Fuerza ${b+1}: ${p.map((x,i)=>ANAME(SOLVER.nodes[path].acts[i])+' '+Math.round(x*100)+'%').join(', ')}">${p.map((x,i)=>`<i style="height:${(x*100).toFixed(1)}%;background:${C[i]}"></i>`).join('')}</div>`).join('')};
  col('sv1','',['#9aa59f','#efb1ab','#e0675e','#9b1c16']);col('sv2','b1',['#9aa59f','#3d7f5c','#c62d26']);
}
solve(2000);solvePre(1500);drawSolver();
buildSliders();buildRivals();buildSeats();$('bAuto').textContent='Pausar';newHand();
setTimeout(runSession,300);
