
// ----- Reto heads-up -----
const HK='mesa-bots-reto-v1';
let hu={seed:(Math.random()*1e9)|0,hi:0,acts:[],idx:0,need:null,done:true,score:{h:0,sum:0,sq:0,log:[]},mode:'gto',st:[newStats(),newStats()]};
try{const s=JSON.parse(localStorage.getItem(HK)||'null');if(s&&s.score){hu.score=s.score;hu.hi=s.hi|0;hu.mode=s.mode||'gto';if(s.seed)hu.seed=s.seed;if(s.st)hu.st=s.st}}catch(e){}
const huSave=()=>{try{localStorage.setItem(HK,JSON.stringify({seed:hu.seed,score:hu.score,hi:hu.hi,mode:hu.mode,st:hu.st}))}catch(e){}};
const human={decide(v){const a=hu.acts[hu.idx++];if(a)return a;throw{need:v}}};
function huTable(){const bp={...P,solver:true,model:hu.mode==='exp',exploit:hu.mode==='exp'?0.6:0};
  return{players:[{name:'Tú',bot:human,st:hu.st[0]},{name:'Bot',bot:smartBot(bp),st:hu.st[1]}],seed:hu.seed}}
function huRun(){
  const T=huTable(),bak=JSON.stringify(hu.st);hu.idx=0;T.keepEvs=true;
  try{const r=playHand(T,hu.hi,true);hu.need=null;hu.done=true;huEnd(r,T)}
  catch(e){if(!e||!e.need)throw e;const s=JSON.parse(bak);hu.st[0]=Object.assign(T.players[0].st,s[0]);hu.st[1]=Object.assign(T.players[1].st,s[1]);hu.need=e.need;huRender(T._evs,e.need,null)}
}
function huRender(evs,need,r){
  const last=evs[evs.length-1],s=last.snap,show=last.show,btn=hu.hi%2;
  $('huBoard').innerHTML=s.board.map(c=>cardH(c)).join('');$('huPot').textContent='Bote '+s.pot;
  const you=$('huYou'),bot=$('huBot'),myHole=need?need.hole:r.hole[0];
  you.querySelector('.cards').innerHTML=myHole.map(c=>cardH(c)).join('');
  you.querySelector('span').textContent=s.pl[0].stack+(btn===0?'  (botón)':'');bot.querySelector('span').textContent=s.pl[1].stack+(btn===1?'  (botón)':'');
  bot.querySelector('.cards').innerHTML=r&&show&&show[1]?r.hole[1].map(c=>cardH(c)).join(''):s.pl[1].folded?'':'<div class="cd bk"></div><div class="cd bk"></div>';
  you.querySelector('.act').textContent=show&&show[0]?show[0]:s.pl[0].act;bot.querySelector('.act').textContent=show&&show[1]?show[1]:s.pl[1].act;
  $('huBets').textContent=[s.pl[1].bet?'Bot: '+s.pl[1].bet:'',s.pl[0].bet?'Tú: '+s.pl[0].bet:''].filter(Boolean).join('   ');
  const botEv=[...evs].reverse().find(e=>e.who===1);
  $('huAct').style.display=need?'grid':'none';$('hDeal').style.display=need?'none':'inline-block';
  if(need){
    $('huMsg').textContent=(botEv?botEv.txt.replace(/^Bot/,'El bot')+'. ':'')+(need.toCall>0?`Te toca: pagar ${need.toCall} o subir.`:'Te toca.');
    $('hC').textContent=need.toCall>0?`Pagar ${Math.min(need.toCall,need.stack)}`:'Pasar';
    const mx=need.myBet+need.stack,mn=Math.min(need.minTo,mx),can=mx>need.cur;
    ['hR','hRn'].forEach(id=>{const x=$(id);x.min=mn;x.max=mx;x.value=mn});
    ['hR','hRn','hRb','hH','hP','hA'].forEach(id=>$(id).disabled=!can);
    $('hRb').textContent=need.cur>0?'Subir a':'Apostar';
  }
}
function huAct(a,to){if(!hu.need)return;hu.acts.push(to!=null?{a,to:Math.round(to)}:{a});huRun()}
$('hF').onclick=()=>huAct(hu.need.toCall>0?'f':'k');
$('hC').onclick=()=>huAct(hu.need.toCall>0?'c':'k');
$('hR').oninput=()=>$('hRn').value=$('hR').value;
$('hRn').oninput=()=>$('hR').value=$('hRn').value;
$('hRb').onclick=()=>huAct('r',+$('hRn').value);
const potTo=f=>{const v=hu.need,p=v.pot+v.toCall;return v.cur+p*f};
$('hH').onclick=()=>huAct('r',Math.max(hu.need.minTo,potTo(0.5)));
$('hP').onclick=()=>huAct('r',Math.max(hu.need.minTo,potTo(1)));
$('hA').onclick=()=>huAct('r',hu.need.myBet+hu.need.stack);
$('hDeal').onclick=()=>{hu.acts=[];hu.done=false;$('huLog').insertAdjacentHTML('afterbegin','<li><b>Mano '+(hu.score.h+1)+'</b></li>');huRun()};
function huEnd(r,T){
  const b=r.net[1]/BB;hu.score.h++;hu.score.sum+=b;hu.score.sq+=b*b;hu.hi++;
  const desc=r.evs.filter(e=>e.who===1&&e.why).map(e=>e.txt+' ('+e.why+')');
  hu.score.log.unshift({n:hu.score.h,b,txt:r.evs[r.evs.length-1].txt});hu.score.log=hu.score.log.slice(0,40);
  huRender(r.evs,null,r);
  $('huMsg').textContent=r.evs[r.evs.length-1].txt+` El bot ${b>=0?'gana':'pierde'} ${Math.abs(b).toLocaleString('es-ES')} bb.`;
  const li=$('huLog').firstChild;if(li){li.innerHTML='';const t=document.createElement('b');t.textContent=`Mano ${hu.score.h}: bot ${nf(b)} bb`;li.appendChild(t);
    desc.forEach(d=>{const s=document.createElement('div');s.className='note';s.textContent=d;li.appendChild(s)})}
  huSave();huScore();
}
function huScore(){
  const S=hu.score,n=S.h,m=n?S.sum/n:0,sd=n>1?Math.sqrt(Math.max(0,S.sq/n-m*m)):0,ci=n>1?1.96*sd/Math.sqrt(n)*100:0,b100=m*100;
  $('huFigs').innerHTML=[[n.toLocaleString('es-ES'),'manos jugadas',''],[nf(S.sum,1),'bb del bot',cls_(S.sum)],[nf(b100),`bb/100 del bot (±${ci.toFixed(0)})`,cls_(b100)]].map(f=>`<div><span class="fig-n ${f[2]}">${f[0]}</span><small>${f[1]}</small></div>`).join('');
  let v,note;
  if(n<30){v=n?'Muy pocas manos para concluir nada':'Aún no hay manos jugadas';note='Con menos de 30 manos el resultado es casi todo suerte.'}
  else if(b100-ci>0){v='El bot gana con un 95% de confianza';note=`Intervalo del 95%: ${nf(b100-ci)} a ${nf(b100+ci)} bb/100. El límite inferior ya está por encima de cero.`}
  else if(b100+ci<0){v='La persona gana al bot con un 95% de confianza';note=`Intervalo del 95%: ${nf(b100-ci)} a ${nf(b100+ci)} bb/100.`}
  else{const need=b100?Math.ceil((1.96*sd*100/Math.abs(b100))**2):0;v=`${b100>=0?'El bot va ganando':'La persona va ganando'}, pero aún puede ser suerte`;note=`Intervalo del 95%: ${nf(b100-ci)} a ${nf(b100+ci)} bb/100, que incluye el cero.${need?` A este ritmo harían falta unas ${need.toLocaleString('es-ES')} manos para que fuese significativo.`:''}`}
  $('huVerdict').textContent=v;$('huVnote').textContent=note;
  if(!$('huLog').children.length)S.log.slice(0,15).forEach(l=>{$('huLog').insertAdjacentHTML('beforeend','<li></li>');$('huLog').lastChild.textContent=`Mano ${l.n}: bot ${nf(l.b)} bb. ${l.txt}`});
}
$('huMode').value=hu.mode;$('huMode').onchange=e=>{hu.mode=e.target.value;huSave()};
$('huReset').onclick=()=>{if($('huReset').dataset.c!=='1'){$('huReset').dataset.c='1';$('huReset').textContent='Pulsa otra vez para borrar';setTimeout(()=>{$('huReset').dataset.c='';$('huReset').textContent='Reiniciar marcador'},4000);return}
  hu.score={h:0,sum:0,sq:0,log:[]};hu.st=[newStats(),newStats()];hu.hi=0;hu.seed=(Math.random()*1e9)|0;$('huLog').innerHTML='';$('huReset').dataset.c='';$('huReset').textContent='Reiniciar marcador';huSave();huScore()};
$('huAct').style.display='none';
