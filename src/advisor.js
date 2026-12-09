
// ===== Asesor independiente: entrada manual, recomendación razonada =====
// No lee ninguna mesa: el usuario introduce la situación y el asesor responde.
// Todas las cantidades internas van en ciegas grandes (bb).
const ADV=(()=>{
  const SUITS='shdc',SUIT_SYM={'♠':0,'♥':1,'♦':2,'♣':3};
  // Carta en texto («Ah», «A♥», «10♦», «td») -> índice 0..51 del motor (rango*4+palo)
  function parseCard(t){
    t=String(t).trim();if(!t)return -1;
    let r=t.slice(0,-1).toUpperCase(),s=t.slice(-1);
    if(r==='10')r='T';
    const ri=RK.indexOf(r);let si=SUIT_SYM[s];
    if(si===undefined)si=SUITS.indexOf(s.toLowerCase());
    if(ri<0||si<0||si===undefined||r.length!==1)return -1;
    return ri*4+si;
  }
  const cardTxt=c=>RK[c>>2]+SUITS[c&3];

  // Posiciones (de primera a última en hablar preflop) y rango de apertura por posición
  const POSITIONS=['UTG','UTG+1','UTG+2','MP','HJ','CO','BTN','SB','BB'];
  const OPEN_RANGE={UTG:.14,'UTG+1':.15,'UTG+2':.16,MP:.17,HJ:.20,CO:.27,BTN:.45,SB:.38,BB:.38};
  const IN_POS={CO:1,BTN:1};
  // Posiciones de una mesa de n jugadores, empezando por el botón
  function tablePositions(n){
    const early=['UTG','UTG+1','UTG+2','MP','HJ','CO'];
    if(n<=2)return['BTN','BB'];
    const k=n-3,rest=k<=0?[]:k===1?['CO']:k===2?['HJ','CO']:k===3?['UTG','HJ','CO']:k===4?['UTG','MP','HJ','CO']:k===5?['UTG','UTG+1','MP','HJ','CO']:early.slice(0,k);
    return['BTN','SB','BB'].concat(rest);
  }

  // Perfiles de rival: multiplican la anchura de sus rangos
  const PROFILES={
    desconocido:{name:'Desconocido',vpip:.28,pfr:.18,three:.06,fold:1},
    roca:{name:'Tight (roca)',vpip:.15,pfr:.10,three:.035,fold:1.15},
    regular:{name:'Regular',vpip:.24,pfr:.19,three:.07,fold:1},
    loose:{name:'Loose-pasivo (paga mucho)',vpip:.50,pfr:.10,three:.03,fold:.7},
    agresivo:{name:'Agresivo (sube mucho)',vpip:.40,pfr:.30,three:.12,fold:.9}
  };
  // Perfil a partir de estadísticas reales (por ejemplo, del analizador de historiales)
  function profileFromStats(st){
    if(!st||!st.hands)return PROFILES.desconocido;
    const w=Math.min(1,st.hands/60),d=PROFILES.desconocido,mix=(a,b)=>a*w+b*(1-w);
    return{name:st.name||'Rival',vpip:mix(st.vpip,d.vpip),pfr:mix(st.pfr,d.pfr),three:mix(st.threeBet||d.three,d.three),fold:st.vpip>0.45&&st.pfr<0.12?0.7:1,fromStats:true,hands:st.hands};
  }

  const pc=x=>Math.round(x*100)+'%';
  const bbTxt=x=>(Math.round(x*10)/10).toLocaleString('es-ES')+' bb';

  // Outs que llevan a escalera o color (proyectos), contados carta a carta
  function drawOuts(hole,board){
    if(board.length<3||board.length>=5)return{outs:0,kind:''};
    const used=new Set(hole.concat(board)),cur=ev(hole.concat(board))>>20;
    if(cur>=4)return{outs:0,kind:''};
    let fl=0,st=0;
    for(let c=0;c<52;c++){if(used.has(c))continue;
      const v=ev(hole.concat(board,[c]))>>20,vb=ev(board.concat([c]))>>20;
      if(v>=4&&vb<v){if(v===5||v===8)fl++;else st++}}
    const kinds=[];if(fl>=7)kinds.push('proyecto de color');if(st>=7)kinds.push('proyecto de escalera abierta');else if(st>=3)kinds.push('escalera interna (gutshot)');
    return{outs:fl+st,kind:kinds.join(' + ')};
  }

  function handLabel(hole,board){
    const name=clsName(cls(hole[0],hole[1]));
    if(board.length<3)return name;
    const v=ev(hole.concat(board)),c=v>>20,R=i=>RK[i];
    const txt=c===1?'pareja de '+R((v>>12)&15):c===2?'doble pareja de '+R((v>>8)&15)+' y '+R((v>>4)&15):c===3?'trío de '+R((v>>8)&15):c===7?'póker de '+R((v>>4)&15):CATS[c].toLowerCase();
    return name+': '+txt;
  }

  // Rango estimado de cada rival (fracción "top X%" de manos) según la línea preflop
  function villainRange(s,prof){
    const line=s.preflopLine||'rivalSube';
    let r=line==='yoSubo'?Math.max(0.12,prof.vpip*0.9):line==='rivalSube'?prof.pfr:line==='tresBet'?prof.three:line==='yo3bet'?Math.max(0.06,prof.pfr*0.45):prof.vpip*1.3;
    if(s.toCall>0){const sz=s.toCall/Math.max(1e-9,s.pot-s.toCall);r*=sz>0.9?0.6:sz>0.5?0.72:0.85}
    if(s.facingRaise)r*=0.55;
    return Math.max(0.02,Math.min(1,r));
  }

  // Normaliza la entrada a bb y aplica valores por defecto
  function normalize(inp){
    const bb=+inp.bb>0?+inp.bb:1,toBB=x=>(+x||0)/bb;
    const s={
      hole:inp.hole.map(c=>typeof c==='number'?c:parseCard(c)),
      board:(inp.board||[]).map(c=>typeof c==='number'?c:parseCard(c)),
      position:inp.position||'BTN',
      players:Math.max(2,Math.min(10,inp.players|0||6)),
      bb,pot:toBB(inp.pot),toCall:toBB(inp.toCall),stack:toBB(inp.stack||100*bb),
      opponents:Math.max(1,inp.opponents|0||1),
      preflopAction:inp.preflopAction||'nadie',limpers:inp.limpers|0,
      preflopLine:inp.preflopLine,facingRaise:!!inp.facingRaise,
      profile:inp.profile&&typeof inp.profile==='object'?inp.profile:PROFILES[inp.profile]||PROFILES.desconocido,
      iters:inp.iters||2500
    };
    if(s.hole.length!==2||s.hole.some(c=>c<0))throw new Error('Faltan tus dos cartas');
    if(s.board.some(c=>c<0)||[0,3,4,5].indexOf(s.board.length)<0)throw new Error('El board debe tener 0, 3, 4 o 5 cartas');
    const all=s.hole.concat(s.board);if(new Set(all).size!==all.length)throw new Error('Hay cartas repetidas');
    if(s.board.length===0&&s.pot<=0){ // bote preflop por defecto: ciegas + cojos + apuesta a pagar
      s.pot=1.5+s.limpers+(s.preflopAction==='nadie'?0:Math.max(0,s.toCall));
    }
    return s;
  }

  // Redondeo a fichas manejables: enteros si la ciega grande es 2 o más, céntimos si no
  const roundChips=(x,bb)=>bb>=2?Math.round(x):Math.round(x*100)/100;
  const out=(action,amountBB,s,o)=>Object.assign({action,amountBB,amount:amountBB==null?null:roundChips(amountBB*s.bb,s.bb)},o);
  const ACT_ES={fold:'Retirarse',check:'Pasar',call:'Pagar',bet:'Apostar',raise:'Subir',allin:'All-in'};

  function preflop(s,R){
    const c=cls(s.hole[0],s.hole[1]),hn=clsName(c),p=HPCT[c],pos=s.position,prof=s.profile;
    const reasons=[],ip=!!IN_POS[pos];let open=OPEN_RANGE[pos]||0.2;
    // Con mesas cortas se abre más ancho desde las primeras posiciones
    if(s.players<=4&&pos!=='SB'&&pos!=='BB')open=Math.max(open,{2:.8,3:.5,4:.33}[s.players]||open);
    reasons.push(`${hn} está en el top ${pc(p)} de las 169 manos iniciales.`);
    const eff=s.stack;
    const eqVs=(rng,n)=>equity(s.hole,[],Array(n||1).fill(rng),Math.min(s.iters,1500),R);
    const need=s.toCall/(s.pot+s.toCall||1);
    // Stack corto: modo push/fold
    if(eff<=15){
      const push=Math.min(0.75,open*(1+(15-eff)/10)*(s.preflopAction==='nadie'?1:0.45));
      reasons.push(`Stack efectivo de ${bbTxt(eff)}: con menos de 15 bb se juega a all-in o retirarse.`);
      if(p<=push)return out('allin',eff,s,{reasons:reasons.concat(`Tu mano entra en el rango de all-in (${pc(push)}).`),p,range:push,clear:p<push*0.7});
      if(s.toCall===0)return out('check',null,s,{reasons:reasons.concat('Pasas gratis desde la ciega grande.'),p,range:push});
      return out('fold',null,s,{reasons:reasons.concat(`Fuera del rango de all-in (${pc(push)}).`),p,range:push,clear:p>push*1.5});
    }
    if(s.preflopAction==='nadie'||s.preflopAction==='limp'){
      const lim=s.preflopAction==='limp'?Math.max(1,s.limpers):0;
      const rng=open*(lim?Math.max(0.55,1-0.15*lim):1);
      if(pos==='BB'&&lim===0&&s.toCall===0)return out('check',null,s,{reasons:reasons.concat('Todos se retiran o completan: pasas en la ciega grande.'),p,range:rng});
      if(p<=rng){
        const to=(pos==='SB'?3:pos==='BB'?4:2.5)+lim*(pos==='BB'?1:1);
        reasons.push(lim?`Hay ${lim} jugador${lim>1?'es':''} que solo pag${lim>1?'an':'a'} (limp): subo para aislar (${pc(rng)} de manos).`:`Desde ${pos} se abre el ${pc(rng)} de manos y la tuya entra.`);
        return out('raise',Math.min(to,eff),s,{reasons,p,range:rng,clear:p<rng*0.7,sizing:`${bbTxt(to)}: ${pos==='SB'?'3 bb desde la ciega pequeña':'2,5 bb'}${lim?' + 1 bb por cada limper':''}`});
      }
      if(s.toCall===0)return out('check',null,s,{reasons:reasons.concat('Fuera de rango, pero pasas gratis.'),p,range:rng});
      if(pos==='SB'&&lim>0&&p<=0.55)return out('call',s.toCall,s,{reasons:reasons.concat('Completas la ciega pequeña: el bote ya tiene limpers y el precio es muy bajo.'),p,range:rng});
      if(lim>0&&p<=0.3&&(pos==='BTN'||pos==='CO')&&s.toCall<=1)return out('call',s.toCall,s,{reasons:reasons.concat('Pagas el limp en posición con una mano especulativa.'),p,range:rng});
      return out('fold',null,s,{reasons:reasons.concat(`Fuera del rango de apertura de ${pos} (${pc(rng)}).`),p,range:rng,clear:p>rng*1.5});
    }
    const pfrRange=s.preflopAction==='subida'?prof.pfr:s.preflopAction==='3bet'?prof.three:prof.three*0.4;
    const villain=Math.max(0.015,pfrRange);
    const realize=pos==='BB'?0.85:ip?0.95:0.78;
    if(s.preflopAction==='subida'){
      const v3=Math.max(0.035,Math.min(0.07,villain*0.3));
      reasons.push(`El que sube juega aprox. el top ${pc(villain)} (${prof.name.toLowerCase()}).`);
      if(p<=v3){const posted=pos==='BB'?1:pos==='SB'?0.5:0,to=(s.toCall+posted)*(ip?3:3.7);return out('raise',Math.min(eff,to),s,{reasons:reasons.concat(`3-bet de valor: tu mano está en el top ${pc(v3)}.`),p,range:v3,clear:p<v3*0.6,sizing:ip?'3x la subida en posición':'3,7x la subida fuera de posición'})}
      const eq=eqVs(villain,Math.max(1,s.opponents));
      reasons.push(`Equidad contra ese rango: ${pc(eq)}; realizas ~${pc(realize)} de ella ${ip?'en posición':pos==='BB'?'cerrando la acción en la ciega grande':'fuera de posición'} → ${pc(eq*realize)}.`);
      reasons.push(`Necesitas ${pc(need)} para pagar (pagas ${bbTxt(s.toCall)} para ganar ${bbTxt(s.pot+s.toCall)}).`);
      const setMine=(c%14===0)&&s.toCall<=eff/15;
      if(eq*realize>=need+0.02||setMine){
        if(setMine&&eq*realize<need+0.02)reasons.push(`Pareja pequeña con odds implícitas: pagas menos de 1/15 de tu stack buscando trío.`);
        return out('call',s.toCall,s,{reasons,p,eq,need,clear:eq*realize>need+0.08});
      }
      return out('fold',null,s,{reasons:reasons.concat('No compensa: tu equidad realizable queda por debajo de lo que necesitas.'),p,eq,need,clear:eq*realize<need-0.06});
    }
    // Ante 3-bet o 4-bet o más
    const v4=s.preflopAction==='3bet'?Math.max(0.012,villain*0.4):0.012;
    reasons.push(`Rango estimado del rival tras ${s.preflopAction==='3bet'?'un 3-bet':'un 4-bet o más'}: top ${pc(villain)}.`);
    if(p<=v4){
      const allin=s.preflopAction!=='3bet'||s.toCall*2.3>=eff*0.4;
      return out(allin?'allin':'raise',allin?eff:Math.min(eff,s.toCall*2.3+1),s,{reasons:reasons.concat(`Tu mano está en el top ${pc(v4)}: vuelves a subir${allin?' all-in':' (4-bet)'}.`),p,range:v4,clear:true,sizing:allin?'all-in':'unas 2,3x el 3-bet'});
    }
    const eq=eqVs(villain,1);
    reasons.push(`Equidad contra ese rango: ${pc(eq)} (realizable ~${pc(eq*realize)}); necesitas ${pc(need)}.`);
    if(eq*realize>=need+0.02&&s.toCall<=eff*0.35)return out('call',s.toCall,s,{reasons,p,eq,need,clear:eq*realize>need+0.08});
    return out('fold',null,s,{reasons:reasons.concat('Sin odds suficientes para seguir.'),p,eq,need,clear:eq*realize<need-0.06});
  }

  function postflop(s,R){
    const prof=s.profile,n=Math.max(1,s.opponents),reasons=[];
    const rng=villainRange(s,prof),ranges=Array(n).fill(rng);
    const eq=equity(s.hole,s.board,ranges,s.iters,R),err=Math.sqrt(eq*(1-eq)/s.iters);
    const d=drawOuts(s.hole,s.board),street=s.board.length===3?'flop':s.board.length===4?'turn':'river';
    const spr=s.stack/Math.max(0.5,s.pot);
    reasons.push(`Tienes ${handLabel(s.hole,s.board)}${d.kind?' con '+d.kind+` (${d.outs} outs, ≈${pc(Math.min(1,d.outs*(street==='flop'?4:2)/100))} de ligar por la regla del ${street==='flop'?'4':'2'})`:''}.`);
    reasons.push(`Rango estimado de ${n>1?'cada rival':'tu rival'}: top ${pc(rng)} (${prof.name.toLowerCase()}${s.toCall>0?', estrechado por su apuesta':''}).`);
    reasons.push(`Equidad Monte Carlo (${s.iters} simulaciones): ${pc(eq)} ± ${Math.max(1,Math.round(err*196))} puntos.`);
    const base={eq,range:rng,outs:d.outs,spr};
    if(s.toCall<=0){
      const need=0.6+0.05*(n-1);
      if(eq>=need){
        const f=eq>0.8?0.75:street==='river'?0.66:0.5,amt=Math.min(s.stack,s.pot*f);
        reasons.push(`Con ${pc(eq)} vas por delante del rango que te paga (umbral ${pc(need)}): apuesta de valor.`);
        if(amt>=s.stack*0.6)return out('allin',s.stack,s,Object.assign(base,{reasons:reasons.concat(`SPR ${spr.toFixed(1)}: el stack restante es pequeño frente al bote, vas all-in.`),clear:eq>need+0.1}));
        return out('bet',amt,s,Object.assign(base,{reasons,sizing:`${Math.round(f*100)}% del bote`,clear:eq>need+0.1}));
      }
      if(n===1&&street!=='river'&&d.outs>=8&&eq>=0.3){
        const amt=Math.min(s.stack,s.pot*0.5);
        return out('bet',amt,s,Object.assign(base,{reasons:reasons.concat(`Semifarol: tu proyecto gana muchas veces si te pagan y el rival puede retirarse ahora.`),sizing:'50% del bote',clear:false}));
      }
      if(n===1&&s.preflopLine==='yoSubo'&&street==='flop'&&eq>=0.35)
        return out('bet',Math.min(s.stack,s.pot*0.33),s,Object.assign(base,{reasons:reasons.concat('Continuation bet pequeña: fuiste el agresor preflop y el rango del rival falla el flop a menudo.'),sizing:'33% del bote',clear:false}));
      return out('check',null,s,Object.assign(base,{reasons:reasons.concat(`Equidad insuficiente para apostar por valor: pasas y controlas el bote.`),clear:eq<need-0.15}));
    }
    const need=s.toCall/(s.pot+s.toCall);
    const implied=street!=='river'&&d.outs>=8?Math.min(0.08,s.stack/(s.pot+s.toCall)*0.02):0;
    const evCall=eq*(s.pot+s.toCall)-s.toCall;
    reasons.push(`Odds del bote: pagas ${bbTxt(s.toCall)} para ganar ${bbTxt(s.pot+s.toCall)} → necesitas ${pc(need)} de equidad.`);
    reasons.push(`EV de pagar ≈ ${pc(eq)}·${bbTxt(s.pot+s.toCall).replace(' bb','')} − ${bbTxt(s.toCall).replace(' bb','')} = ${evCall>=0?'+':''}${bbTxt(evCall)}.`);
    Object.assign(base,{need,evCall});
    if(eq>=0.72&&s.stack>s.toCall){
      const to=Math.min(s.stack,s.toCall*3);
      if(to>=s.stack*0.6)return out('allin',s.stack,s,Object.assign(base,{reasons:reasons.concat('Equidad muy alta y poco stack detrás: all-in.'),clear:true}));
      return out('raise',to,s,Object.assign(base,{reasons:reasons.concat(`Equidad muy alta: subes por valor para cobrar más.`),sizing:'unas 3x su apuesta',clear:eq>0.8}));
    }
    if(eq+implied>=need){
      if(implied>0&&eq<need)reasons.push(`Odds implícitas: con ${bbTxt(s.stack)} detrás, si ligas cobrarás más en las siguientes calles.`);
      if(spr<1&&eq>=need+0.05)return out('allin',s.stack,s,Object.assign(base,{reasons:reasons.concat('Te quedan muy pocas fichas comparado con el bote: mejor all-in que pagar.'),clear:false}));
      return out('call',s.toCall,s,Object.assign(base,{reasons:reasons.concat('Tu equidad supera lo que necesitas: pagar es rentable a largo plazo.'),clear:eq>need+0.1}));
    }
    return out('fold',null,s,Object.assign(base,{reasons:reasons.concat('Tu equidad no alcanza las odds del bote: retirarte pierde menos.'),clear:eq<need-0.1}));
  }

  // Punto de entrada: devuelve {action, amount (en fichas), amountBB, reasons[], eq, need, ...}
  function advise(inp){
    const s=normalize(inp);
    const seed=hash(s.hole[0]*53+s.hole[1],s.board.reduce((a,c)=>a*53+c+1,7)^Math.round(s.pot*10)^Math.round(s.toCall*100)<<8);
    const R=mulberry(seed);
    const r=s.board.length===0?preflop(s,R):postflop(s,R);
    r.label=ACT_ES[r.action]+(r.amount!=null&&r.action!=='fold'&&r.action!=='check'?' '+r.amount.toLocaleString('es-ES')+(r.action==='raise'?' (total)':''):'');
    r.input=s;return r;
  }
  return{advise,roundChips,parseCard,cardTxt,POSITIONS,OPEN_RANGE,PROFILES,profileFromStats,tablePositions,drawOuts,ACT_ES};
})();
