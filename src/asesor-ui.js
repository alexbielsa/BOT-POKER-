
// ===== Interfaz del asesor, del analizador de historiales y de las sesiones =====
(()=>{
  const g=id=>document.getElementById(id);
  if(!g('asesor'))return;
  const SKEY='asesor-poker-v1',SUITC='shdc',SSYM=['♠','♥','♦','♣'];
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const fmt=(x,d=1)=>(+x).toLocaleString('es-ES',{maximumFractionDigits:d});
  const pc=x=>Math.round(x*100)+'%';
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

  // ---------- Sesiones (varias a la vez, guardadas en este navegador) ----------
  const blankDraft=()=>({cards:[-1,-1,-1,-1,-1,-1,-1],pos:'BTN',pre:'nadie',line:'rivalSube',pot:'',call:'',stackNow:'',opp:1,prof:'desconocido'});
  const newSession=name=>({id:uid(),name,player:'',sb:1,bb:2,players:6,stack:200,hands:[],log:[],draft:blankDraft()});
  let store;
  function load(){
    try{store=JSON.parse(localStorage.getItem(SKEY)||'null')}catch(e){store=null}
    if(!store||!store.sessions||!Object.keys(store.sessions).length){const s=newSession('Sesión 1');store={current:s.id,sessions:{[s.id]:s}}}
    if(!store.sessions[store.current])store.current=Object.keys(store.sessions)[0];
    for(const s of Object.values(store.sessions)){s.draft=Object.assign(blankDraft(),s.draft||{});s.hands=s.hands||[];s.log=s.log||[]}
  }
  let saveT=null;
  function save(now){clearTimeout(saveT);const f=()=>{try{localStorage.setItem(SKEY,JSON.stringify(store));g('hMsg').classList.remove('neg')}catch(e){g('hMsg').textContent='No se pudo guardar: el almacenamiento del navegador está lleno. Exporta la sesión y vacía manos.';g('hMsg').classList.add('neg')}};if(now)f();else saveT=setTimeout(f,250)}
  load();
  const S=()=>store.sessions[store.current];
  const D=()=>S().draft;

  function renderSessions(){
    g('aSess').innerHTML=Object.values(store.sessions).map(s=>`<option value="${s.id}"${s.id===store.current?' selected':''}>${esc(s.name)}${s.player?' · '+esc(s.player):''} (${s.hands.length} manos)</option>`).join('');
    g('aSessName').value=S().name;g('hHero').value=S().player||'';
    g('aSB').value=S().sb;g('aBB').value=S().bb;
  }
  g('aSess').onchange=e=>{store.current=e.target.value;save();renderAll()};
  g('aSessNew').onclick=()=>{const s=newSession('Sesión '+(Object.keys(store.sessions).length+1));Object.assign(s,{sb:S().sb,bb:S().bb,players:S().players,stack:S().stack});store.sessions[s.id]=s;store.current=s.id;save();renderAll();g('aSessName').select()};
  g('aSessName').oninput=e=>{S().name=e.target.value||'Sin nombre';save();const o=g('aSess').selectedOptions[0];if(o)o.textContent=S().name+(S().player?' · '+S().player:'')+` (${S().hands.length} manos)`};
  const twoStep=(btn,label,fn)=>{btn.onclick=()=>{if(btn.dataset.c){btn.dataset.c='';btn.textContent=label;fn()}else{btn.dataset.c='1';btn.textContent='Pulsa otra vez para confirmar';setTimeout(()=>{if(btn.dataset.c){btn.dataset.c='';btn.textContent=label}},3000)}}};
  twoStep(g('aSessDel'),'Borrar',()=>{delete store.sessions[store.current];load();save(true);renderAll()});
  addEventListener('storage',e=>{if(e.key===SKEY){const cur=store.current;load();if(store.sessions[cur])store.current=cur;renderAll()}});

  // ---------- Entrada de la mano ----------
  const BBv=()=>+S().bb>0?+S().bb:1;
  const positions=()=>{const t=ADV.tablePositions(S().players),pre=t.slice(3),order=pre.concat(t.slice(0,3));return S().players===2?['BTN','BB']:order};
  const posted=pos=>S().players===2?(pos==='BTN'?0.5:1):pos==='SB'?0.5:pos==='BB'?1:0;
  const usedSet=()=>new Set(D().cards.filter(c=>c>=0));
  const boardN=()=>D().cards.slice(2).filter(c=>c>=0).length;

  function grid(){
    const used=usedSet();let h='';
    for(let s=0;s<4;s++)for(let r=12;r>=0;r--){const c=r*4+s;h+=`<button data-c="${c}" class="${s===1||s===2?'r':''}${used.has(c)?' used':''}" aria-label="${RK[r]}${SSYM[s]}">${RK[r]}${SSYM[s]}</button>`}
    g('aGrid').innerHTML=h;
  }
  function slots(){
    const cs=D().cards,next=cs.indexOf(-1);
    g('aSlots').innerHTML=cs.map((c,i)=>(i===2?'<span class="sep"></span>':'')+`<button class="slot${c>=0?' f':''}${c>=0&&((c&3)===1||(c&3)===2)?' r':''}${i===next?' nx':''}" data-i="${i}" title="${c>=0?'Quitar carta':i<2?'Tu carta':'Board'}">${c>=0?RK[c>>2]+SSYM[c&3]:`<small>${i<2?'Tú':i<5?'Flop':i===5?'Turn':'River'}</small>`}</button>`).join('');
  }
  g('aGrid').onclick=e=>{const b=e.target.closest('button');if(!b||b.classList.contains('used'))return;const cs=D().cards,i=cs.indexOf(-1);if(i<0)return;
    const prevBoard=boardN();cs[i]=+b.dataset.c;onStreet(prevBoard);syncType();changed()};
  g('aSlots').onclick=e=>{const b=e.target.closest('.slot');if(!b)return;const i=+b.dataset.i,prev=boardN();D().cards[i]=-1;onStreet(prev);syncType();changed()};
  const syncType=()=>{const cs=D().cards,t=c=>c>=0?RK[c>>2]+SUITC[c&3]:'';g('aType').value=(t(cs[0])+t(cs[1])+' '+cs.slice(2).map(t).join('')).trim()};
  g('aType').oninput=e=>{
    const toks=(e.target.value.match(/(10|[2-9tjqka])\s*[shdc♠♥♦♣]/gi)||[]).map(x=>ADV.parseCard(x.replace(/\s+/g,'')));
    const prev=boardN(),cs=[-1,-1,-1,-1,-1,-1,-1],seen=new Set();let k=0;
    for(const c of toks){if(c<0||seen.has(c)||k>6)continue;seen.add(c);cs[k++]=c}
    D().cards=cs;onStreet(prev);changed(true)};
  // Al cambiar de calle se ajustan las cantidades por defecto
  function onStreet(prev){
    const n=boardN(),d=D();if(prev===n)return;
    if(prev===0&&n>=3){const bb=BBv(),o=d.opp,est=d.line==='tresBet'||d.line==='yo3bet'?9*(o+1)+1:d.line==='limp'?(o+1)+0.5:2.5*(o+1)+1;
      if(!d.potEdited)d.pot=+(est*bb).toFixed(2);d.call=0}
    else if(n>prev&&n>3)d.call=0;
    if(n===0)prefill();
  }
  // Cantidades típicas según lo ocurrido antes que tú (2,5 bb de apertura, 3-bet a 9 bb, 4-bet a 22 bb)
  function prefill(){
    const d=D(),bb=BBv(),p=posted(d.pos),lim=d.pre==='limp'?Math.max(1,d.opp):0;
    const raiseTo={subida:2.5,'3bet':9,'4bet':22}[d.pre]||0;
    const mine=d.pre==='3bet'?2.5:d.pre==='4bet'?9:p;
    const toCall=raiseTo?Math.max(0,raiseTo-mine):Math.max(0,1-p);
    const pot=raiseTo?1.5-p+mine+raiseTo:1.5+lim;
    d.call=+(toCall*bb).toFixed(2);d.pot=+(pot*bb).toFixed(2);d.potEdited=false;
  }
  function seg(id,items,cur,fn){
    const el=g(id);el.innerHTML=items.map(([v,t])=>`<button data-v="${esc(v)}" class="${String(v)===String(cur)?'on':''}" aria-pressed="${String(v)===String(cur)}">${esc(t)}</button>`).join('');
    el.onclick=e=>{const b=e.target.closest('button');if(b){fn(b.dataset.v);changed()}};
  }
  function controls(){
    const d=D(),pre=boardN()===0,ps=positions();
    if(!ps.includes(d.pos))d.pos=ps.includes('BTN')?'BTN':ps[0];
    seg('aPlayers',[2,3,4,5,6,7,8,9].map(n=>[n,n===2?'HU':n+'']),S().players,v=>{S().players=+v;if(boardN()===0)prefill()});
    seg('aPos',ps.map(p=>[p,S().players===2&&p==='BTN'?'BTN/SB':p]),d.pos,v=>{d.pos=v;if(boardN()===0)prefill()});
    seg('aPre',[['nadie','Nadie ha entrado'],['limp','Limp'],['subida','Subida'],['3bet','3-bet'],['4bet','4-bet+']],d.pre,v=>{d.pre=v;prefill()});
    seg('aLine',[['yoSubo','Yo subí'],['rivalSube','Rival subió'],['yo3bet','Yo hice 3-bet'],['tresBet','Rival hizo 3-bet'],['limp','Sin subidas']],d.line,v=>{d.line=v});
    g('aPreG').hidden=!pre;g('aLineG').hidden=pre;
    const quick=pre?[[1,'Pagar 1 bb'],[2.5,'2,5 bb'],[3,'3 bb'],[4,'4 bb']].map(([x,t])=>['p'+x,t]):[['0','Pasa'],['0.33','⅓'],['0.5','½'],['0.66','⅔'],['1','Bote'],['1.5','1,5x']];
    seg('aQuick',quick,'',v=>{
      const bb=BBv();
      if(v[0]==='p'){const x=+v.slice(1);d.pre=x<=1?'limp':'subida';d.call=+(Math.max(0,x-posted(d.pos))*bb).toFixed(2);d.pot=+((1.5+(x>1?x:0)+(x<=1?Math.max(1,d.opp):0))*bb).toFixed(2);return}
      const base=Math.max(0,(+d.pot||0)-(+d.call||0)),bet=ADV.roundChips(base*+v,bb);d.call=bet;d.pot=ADV.roundChips(base+bet,bb);d.potEdited=true});
    seg('aOpp',[[1,'1'],[2,'2'],[3,'3'],[4,'4+']],d.opp,v=>{d.opp=+v});
    // Perfiles: genéricos + jugadores de los historiales de esta sesión
    const st=sessionStats(),names=Object.values(st).filter(x=>x.name!==S().player&&x.hands>=5).sort((a,b)=>b.hands-a.hands).slice(0,40);
    g('aProf').innerHTML=Object.entries(ADV.PROFILES).map(([k,p])=>`<option value="${k}">${esc(p.name)}</option>`).join('')+
      (names.length?`<optgroup label="Jugadores de tus historiales">${names.map(x=>`<option value="p:${esc(x.name)}">${esc(x.name)} · VPIP ${pc(x.vpipPct)} / PFR ${pc(x.pfrPct)} (${x.hands} manos)</option>`).join('')}</optgroup>`:'');
    g('aProf').value=d.prof;if(g('aProf').value!==d.prof){d.prof='desconocido';g('aProf').value='desconocido'}
    g('aPot').value=d.pot;g('aCall').value=d.call;g('aStack').value=d.stackNow!==''?d.stackNow:S().stack;
  }
  g('aProf').onchange=e=>{D().prof=e.target.value;changed()};
  g('aPot').oninput=e=>{D().pot=e.target.value;D().potEdited=true;changed(true)};
  g('aCall').oninput=e=>{D().call=e.target.value;changed(true)};
  g('aStack').oninput=e=>{D().stackNow=e.target.value;S().stack=+e.target.value||S().stack;changed(true)};
  g('aSB').oninput=e=>{S().sb=+e.target.value||0;save()};
  g('aBB').oninput=e=>{const old=BBv();S().bb=+e.target.value||0;if(S().bb>0&&boardN()===0){prefill();if(D().stackNow==='')S().stack=+(S().stack/old*S().bb).toFixed(2)}changed()};

  function newHandClick(){
    const d=D();
    // En la siguiente mano el botón avanza: tu posición pasa a la anterior en el orden de la mesa
    const t=ADV.tablePositions(S().players),k=t.indexOf(d.pos);
    S().draft=Object.assign(blankDraft(),{pos:k>=0?t[(k-1+t.length)%t.length]:d.pos,opp:1,prof:d.prof,line:d.line});
    prefill();syncType();changed();g('aType').focus();
  }
  g('aClear').onclick=newHandClick;
  addEventListener('keydown',e=>{const a=document.activeElement;if(e.key==='Escape'&&(a===document.body||g('asesor').contains(a)))newHandClick()});

  // ---------- Recomendación ----------
  let advT=null,last=null;
  function profileValue(){
    const v=D().prof;if(v&&v.startsWith('p:')){const st=sessionStats()[v.slice(2)];if(st)return HH.asProfile(st)}
    return v||'desconocido';
  }
  function compute(){
    const d=D(),cs=d.cards,hole=cs.slice(0,2),board=cs.slice(2).filter(c=>c>=0);
    const rec=g('aRec');last=null;
    if(hole.some(c=>c<0)){rec.className='rec fold';rec.textContent='Elige tus dos cartas';g('aWhy').innerHTML='<li>Pulsa dos cartas en la cuadrícula o escribe, por ejemplo, «AhKd».</li>';g('aFigs').innerHTML='';return}
    if(board.length&&board.length<3){rec.className='rec fold';rec.textContent='Falta el flop';g('aWhy').innerHTML='<li>El board necesita 3, 4 o 5 cartas.</li>';g('aFigs').innerHTML='';return}
    try{
      const r=ADV.advise({hole,board,position:d.pos,players:S().players,bb:BBv(),pot:+d.pot||0,toCall:+d.call||0,stack:+(d.stackNow!==''?d.stackNow:S().stack)||100*BBv(),
        opponents:d.opp,preflopAction:d.pre,limpers:d.pre==='limp'?d.opp:0,preflopLine:d.line,profile:profileValue()});
      last=r;rec.className='rec '+r.action;rec.textContent=r.label;
      const f=[];
      if(r.eq!=null)f.push([pc(r.eq),'equidad']);
      if(r.need!=null)f.push([pc(r.need),'necesitas (odds)']);
      if(r.evCall!=null)f.push([(r.evCall>=0?'+':'')+fmt(r.evCall*BBv(),1),'EV de pagar (fichas)']);
      if(r.p!=null)f.push(['top '+pc(r.p),'fuerza preflop']);
      if(r.range!=null&&board.length)f.push(['top '+pc(r.range),'rango rival']);
      if(r.sizing)f.push([r.sizing,'tamaño']);
      g('aFigs').innerHTML=f.map(([n,t])=>`<div><span class="fig-n">${esc(n)}</span><small>${esc(t)}</small></div>`).join('');
      g('aWhy').innerHTML=r.reasons.map(x=>`<li>${esc(x)}</li>`).join('');
    }catch(e){rec.className='rec fold';rec.textContent='Revisa la entrada';g('aWhy').innerHTML=`<li>${esc(e.message)}</li>`;g('aFigs').innerHTML=''}
  }
  // Barra fija en el móvil con la recomendación siempre a la vista
  const bar=()=>{const r=g('aRec');g('aBarT').textContent=r.textContent;g('aBarS').textContent=last&&last.eq!=null?'equidad '+pc(last.eq)+(last.need!=null?' · necesitas '+pc(last.need):''):last&&last.p!=null?'top '+pc(last.p):''};
  g('aBar').onclick=()=>g('aRec').scrollIntoView({behavior:'smooth',block:'start'});
  function changed(keepType){grid();slots();controls();if(!keepType)syncType();save();clearTimeout(advT);advT=setTimeout(()=>{compute();bar()},40)}
  g('aSave').onclick=()=>{
    if(!last){g('aSaved').textContent='Primero completa la mano.';return}
    const d=D(),t=c=>RK[c>>2]+SSYM[c&3];
    S().log.unshift({t:Date.now(),hole:d.cards.slice(0,2).map(t).join(''),board:d.cards.slice(2).filter(c=>c>=0).map(t).join(''),pos:d.pos,rec:last.label,eq:last.eq});
    S().log=S().log.slice(0,500);save();renderLog();g('aSaved').textContent='Guardada.';setTimeout(()=>g('aSaved').textContent='',1500);
  };
  function renderLog(){
    const L=S().log;g('aLog').innerHTML=L.length?L.slice(0,40).map(x=>`<li><span><b>${esc(x.hole)}</b> ${esc(x.board||'preflop')} · ${esc(x.pos)}</span><span>${esc(x.rec)}${x.eq!=null?' · '+pc(x.eq):''}</span></li>`).join(''):'<li class="note">Todavía no has guardado ninguna mano.</li>';
  }

  // ---------- Historiales ----------
  let statsCache=null,statsKey='';
  function prepHands(hands,player){
    return hands.map(h=>{if(player&&h.heroCards&&!h.holes[player]&&h.players.some(p=>p.name===player)){const c=Object.assign({},h,{holes:Object.assign({},h.holes,{[player]:h.heroCards}),hero:player});return c}return h});
  }
  function scopeHands(){
    const all=g('hAll').checked?Object.values(store.sessions):[S()];
    const seen=new Set(),out=[];
    for(const s of all)for(const h of prepHands(s.hands,s.player)){const k=h.site+':'+h.id;if(!seen.has(k)){seen.add(k);out.push(h)}}
    return out;
  }
  function sessionStats(){
    const hs=scopeHands(),key=store.current+'|'+g('hAll').checked+'|'+hs.length;
    if(key!==statsKey){statsCache=HH.computeStats(hs);statsKey=key}
    return statsCache;
  }
  async function readFiles(files){const out=[];for(const f of files)out.push(await f.text());return out}
  g('hHero').oninput=e=>{S().player=e.target.value.trim();statsKey='';save();renderSessions();renderHistory()};
  g('hAdd').onclick=async()=>{
    const texts=[];if(g('hText').value.trim())texts.push(g('hText').value);
    if(g('hFile').files.length)texts.push(...await readFiles(g('hFile').files));
    if(!texts.length){g('hMsg').textContent='Pega un historial o elige archivos.';return}
    const s=S(),have=new Set(s.hands.map(h=>h.site+':'+h.id));let add=0,dup=0;const kinds=new Set();
    for(const t of texts){const r=HH.parse(t,{hero:s.player||null});if(r.kind)kinds.add(r.kind==='pokernow'?'PokerNow':'PokerStars');
      for(const h of r.hands){const k=h.site+':'+h.id;if(have.has(k)){dup++;continue}have.add(k);s.hands.push(h);add++;if(!s.player&&h.hero)s.player=h.hero}}
    g('hText').value='';g('hFile').value='';statsKey='';errCache.clear();save(true);
    g('hMsg').textContent=kinds.size?`Importadas ${add} manos nuevas${dup?` (${dup} ya estaban)`:''} · formato ${[...kinds].join(' y ')}.`:'No reconozco el formato. Acepto texto de PokerStars/Home Games y el CSV de registro de PokerNow.';
    renderSessions();renderAll();
  };
  g('hAll').onchange=()=>{statsKey='';renderHistory()};
  g('hWho').onchange=()=>renderHistory(true);
  g('hSev').onchange=()=>renderErrors();
  // Errores: se calculan por tandas para no bloquear la página
  const errCache=new Map();let errJob=0,errList=[];
  function renderErrors(){
    const sev=g('hSev').value,L=errList.filter(e=>!sev||(sev==='alta'?e.severity==='alta':e.severity!=='baja'));
    g('hErrs').innerHTML=L.slice(0,300).map(e=>`<li><span class="sev ${e.severity}">${e.severity}</span><b>Mano ${esc(e.hand)}</b> · ${esc(e.street)} · ${esc(e.pos)} · ${esc(e.cards)}${e.board?' | '+esc(e.board):''}<br>${esc(e.msg)} Jugó: <b>${esc(e.actual)}</b>. Asesor: <b>${esc(e.advice)}</b>${e.lossBB!=null?` (≈${fmt(e.lossBB)} bb de EV)`:''}<details><summary>Razonamiento</summary><ul>${e.reasons.map(r=>`<li>${esc(r)}</li>`).join('')}</ul></details></li>`).join('')||'<li class="note">Sin errores claros en las manos analizadas.</li>';
  }
  function runErrors(hands,who,stats){
    const job=++errJob;errList=[];let i=0;
    const tick=()=>{if(job!==errJob)return;const t0=performance.now();
      while(i<hands.length&&performance.now()-t0<30){const h=hands[i++],k=h.site+':'+h.id+'|'+who;
        if(!errCache.has(k))errCache.set(k,HH.analyzeHand(h,stats,who));errList.push(...errCache.get(k))}
      g('hErrN').textContent=i<hands.length?`Analizando ${i}/${hands.length} manos…`:`${errList.length} posibles errores en ${hands.length} manos`;
      renderErrors();if(i<hands.length)setTimeout(tick,0)};
    tick();
  }
  function renderHistory(keepWho){
    const hands=scopeHands(),st=sessionStats(),rows=Object.values(st).sort((a,b)=>b.hands-a.hands),me=S().player;
    if(!hands.length){g('hMsg').textContent=g('hMsg').textContent||'Aún no hay manos importadas en esta sesión.';g('hStats').innerHTML='';g('hPos').innerHTML='';g('hErrs').innerHTML='';g('hFigs').innerHTML='';g('hWho').innerHTML='';g('hErrN').textContent='';return}
    const prev=g('hWho').value;
    g('hWho').innerHTML=rows.map(r=>`<option${r.name===(keepWho?prev:me||prev)?' selected':''}>${esc(r.name)}</option>`).join('');
    const who=g('hWho').value,w=st[who];
    const af=x=>x===Infinity?'∞':fmt(x,1);
    g('hStats').innerHTML='<tr><th>Jugador</th><th>Manos</th><th>VPIP</th><th>PFR</th><th>3-bet</th><th>AF</th><th>WTSD</th><th>W$SD</th><th>Neto (bb)</th><th>bb/100</th></tr>'+
      rows.map(r=>`<tr class="${r.name===me?'me':''}"><td>${esc(r.name)}</td><td>${r.hands}</td><td>${pc(r.vpipPct)}</td><td>${pc(r.pfrPct)}</td><td>${r.threeOpp?pc(r.threeBet):'–'}</td><td>${af(r.af)}</td><td>${r.sawFlop?pc(r.wtsdPct):'–'}</td><td>${r.wtsd?pc(r.wsdPct):'–'}</td><td class="${r.netBB>0?'pos':r.netBB<0?'neg':''}">${fmt(r.netBB)}</td><td class="${r.bb100>0?'pos':r.bb100<0?'neg':''}">${fmt(r.bb100)}</td></tr>`).join('');
    const order=['UTG','UTG+1','UTG+2','MP','HJ','CO','BTN','SB','BB'];
    g('hPos').innerHTML='<tr><th>Posición</th><th>Manos</th><th>Neto (bb)</th><th>bb/100</th></tr>'+order.filter(p=>w&&w.byPos[p]).map(p=>{const x=w.byPos[p],b=x.netBB/x.hands*100;return`<tr><td>${p}</td><td>${x.hands}</td><td class="${x.netBB>0?'pos':x.netBB<0?'neg':''}">${fmt(x.netBB)}</td><td class="${b>0?'pos':b<0?'neg':''}">${fmt(b)}</td></tr>`}).join('');
    g('hFigs').innerHTML=[[hands.length,'manos'],[rows.length,'jugadores'],[w?fmt(w.bb100):'–','bb/100 de '+who],[w?pc(w.vpipPct)+' / '+pc(w.pfrPct):'–','VPIP / PFR de '+who]].map(([n,t])=>`<div><span class="fig-n">${esc(n)}</span><small>${esc(t)}</small></div>`).join('');
    if(g('hMsg').textContent.startsWith('Aún no'))g('hMsg').textContent=`${hands.length} manos en ${g('hAll').checked?'todas las sesiones':'esta sesión'}.`;
    runErrors(hands,who,st);
  }
  g('hExport').onclick=()=>{const s=S(),b=new Blob([JSON.stringify({tipo:'sesion-asesor-poker',version:1,sesion:s},null,1)],{type:'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(b);a.download=(s.name||'sesion').replace(/[^\w.-]+/g,'_')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
  g('hImport').onchange=async e=>{const f=e.target.files[0];if(!f)return;
    try{const j=JSON.parse(await f.text()),s=j.sesion||j;if(!s||!Array.isArray(s.hands))throw 0;s.id=uid();s.draft=Object.assign(blankDraft(),s.draft||{});s.log=s.log||[];store.sessions[s.id]=s;store.current=s.id;save(true);g('hMsg').textContent=`Sesión «${s.name}» importada con ${s.hands.length} manos.`;renderAll()}
    catch(err){g('hMsg').textContent='Ese archivo no es una sesión exportada desde aquí.'}e.target.value=''};
  twoStep(g('hClear'),'Vaciar manos de la sesión',()=>{S().hands=[];statsKey='';errCache.clear();save(true);g('hMsg').textContent='Manos borradas de esta sesión.';renderAll()});

  function renderAll(){statsKey='';renderSessions();if(boardN()===0&&D().call==='')prefill();changed();renderLog();renderHistory()}
  renderAll();
})();
