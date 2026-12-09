
// ===== Analizador de historiales de manos =====
// Lee historiales exportados (texto de PokerStars/Home Games y registro CSV de PokerNow),
// calcula estadísticas por jugador y señala posibles errores comparando con el asesor.
const HH=(()=>{
  const num=t=>{if(t==null)return 0;const m=String(t).replace(/[^\d.,-]/g,'');
    // "1,000.50" o "1.000,50" o "1000"
    let x=m;if(/^-?\d+,\d{1,2}$/.test(x))x=x.replace(',','.');else if(/,\d{1,2}$/.test(x)&&x.indexOf('.')>=0)x=x.replace(/\./g,'').replace(',','.');else x=x.replace(/,/g,'');
    const v=parseFloat(x);return isFinite(v)?v:0};
  const cardsIn=t=>(String(t).match(/(10|[2-9TJQKA])\s*[shdc♠♥♦♣]/gi)||[]).map(x=>ADV.parseCard(x.replace(/\s+/g,''))).filter(c=>c>=0);
  const newHand=site=>({id:'',site,sb:0,bb:0,buttonSeat:null,dealer:null,players:[],holes:{},hero:null,board:[],actions:[],returned:{},won:{},shown:{}});

  // ---------- PokerStars (y formatos derivados: Home Games, dinero ficticio, torneos) ----------
  function parseStars(text,opt){
    const hands=[];let h=null,street=0,inSummary=false;
    const lines=text.replace(/\r/g,'').split('\n');
    const push=()=>{if(h&&h.players.length>=2&&h.actions.length)hands.push(h);h=null};
    for(let raw of lines){
      const line=raw.replace(/^﻿/,'').trim();if(!line)continue;
      const hm=line.match(/Hand #\s*([\w-]+)\s*:/i);
      if(hm&&!/^Seat \d+:/.test(line)){push();h=newHand('pokerstars');h.id=hm[1];street=0;inSummary=false;
        const bl=[...line.matchAll(/\(([^()]*)\)/g)].map(x=>x[1].match(/^\D*?([\d.,]+)\s*\/\s*\D*?([\d.,]+)/)).filter(Boolean).pop();
        if(bl){h.sb=num(bl[1]);h.bb=num(bl[2])}continue}
      if(!h)continue;
      if(/^\*\*\* SUMMARY/i.test(line)){inSummary=true;continue}
      if(inSummary)continue;
      let m;
      if((m=line.match(/Seat #(\d+) is the button/i))){h.buttonSeat=+m[1];continue}
      if((m=line.match(/^Seat (\d+): (.+?) \(\s*[^\d(]*([\d.,]+)\s*[^)]*in chips/i))){h.players.push({seat:+m[1],name:m[2],stack:num(m[3])});continue}
      if((m=line.match(/^Dealt to (.+?) \[([^\]]+)\]/i))){h.hero=m[1];h.holes[m[1]]=cardsIn(m[2]);continue}
      if((m=line.match(/^\*\*\* (FIRST |SECOND )?(FLOP|TURN|RIVER) \*\*\*(.*)$/i))){
        if(m[1]&&/second/i.test(m[1]))continue;
        street={FLOP:1,TURN:2,RIVER:3}[m[2].toUpperCase()];
        const br=m[3].match(/\[[^\]]+\]/g)||[];if(street===1)h.board=cardsIn(br[0]||'');else h.board=h.board.slice(0,street+1).concat(cardsIn(br[br.length-1]||'')).slice(0,street+2);
        continue}
      if(/^\*\*\* (HOLE CARDS|PRE-?FLOP)/i.test(line)){street=0;continue}
      if((m=line.match(/^Uncalled bet \(\s*([^)]+)\) returned to (.+)$/i))){h.returned[m[2]]=(h.returned[m[2]]||0)+num(m[1]);continue}
      if((m=line.match(/^(.+?) collected (\S+) from/i))){h.won[m[1]]=(h.won[m[1]]||0)+num(m[2]);continue}
      if((m=line.match(/^(.+?): shows \[([^\]]+)\]/i))){h.shown[m[1]]=cardsIn(m[2]);h.holes[m[1]]=h.shown[m[1]];continue}
      if((m=line.match(/^(.+?): (posts small & big blinds|posts small blind|posts big blind|posts the ante|posts straddle|posts|folds|checks|calls|bets|raises)\b\s*(.*)$/i))){
        const name=m[1],verb=m[2].toLowerCase(),rest=m[3],allin=/all-in/i.test(rest);
        if(verb==='raises'){const t=rest.match(/to\s+\S*?([\d.,]+)/i);h.actions.push({street,name,type:'raise',to:num(t?t[1]:rest),allin})}
        else if(verb==='calls')h.actions.push({street,name,type:'call',amount:num(rest),allin});
        else if(verb==='bets')h.actions.push({street,name,type:'bet',amount:num(rest),allin});
        else if(verb==='checks')h.actions.push({street,name,type:'check'});
        else if(verb==='folds')h.actions.push({street,name,type:'fold'});
        else if(verb==='posts the ante')h.actions.push({street:0,name,type:'ante',amount:num(rest)});
        else{const amt=num(rest.split(' ')[0]);h.actions.push({street:0,name,type:'post',amount:amt,blind:verb.includes('small &')?'sbbb':verb.includes('small')?'sb':verb.includes('big')?'bb':'other'})}
      }
    }
    push();
    for(const x of hands){if(!x.bb){const b=x.actions.find(a=>a.blind==='bb');x.bb=b?b.amount:1}if(!x.sb)x.sb=x.bb/2}
    return hands;
  }

  // ---------- PokerNow (registro CSV "entry,at,order") ----------
  function csvRows(text){
    const rows=[];let row=[],f='',q=false;
    for(let i=0;i<text.length;i++){const ch=text[i];
      if(q){if(ch==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=ch}
      else if(ch==='"')q=true;else if(ch===','){row.push(f);f=''}else if(ch==='\n'){row.push(f);rows.push(row);row=[];f=''}else if(ch!=='\r')f+=ch}
    if(f||row.length){row.push(f);rows.push(row)}
    return rows;
  }
  function parsePokerNow(text,opt){
    let rows=csvRows(text).filter(r=>r.length&&r[0]);
    if(rows.length&&/^entry$/i.test(rows[0][0]))rows=rows.slice(1);
    const hasOrder=rows.every(r=>r[2]&&/^\d+$/.test(r[2]));
    if(hasOrder)rows.sort((a,b)=>(+a[2])-(+b[2]));
    else if(rows.length>1&&/ending hand/i.test(rows[0][0]))rows.reverse(); // el CSV suele venir de más nuevo a más antiguo
    const short=n=>n.replace(/\s*@\s*\S+$/,'').trim();
    const nm=t=>{const m=t.match(/^"(.+?)"/);return m?short(m[1]):null};
    const heroName=opt&&opt.hero;
    const hands=[];let h=null,street=0;
    for(const r of rows){const e=r[0].trim();let m;
      if((m=e.match(/^-- starting hand #(\d+)[^(]*(?:\(id: ([^)]+)\))?.*?(?:\(dealer: "(.+?)"\))?/i))){
        if(h&&h.actions.length)hands.push(h);
        h=newHand('pokernow');h.id=m[2]||m[1];h.dealer=m[3]?short(m[3]):null;street=0;
        if(/Omaha/i.test(e))h.skip=true;continue}
      if(!h)continue;
      if(/^-- ending hand/i.test(e)){if(h.actions.length&&!h.skip)hands.push(h);h=null;continue}
      if((m=e.match(/^Player stacks:(.*)$/i))){
        for(const p of m[1].split('|')){const x=p.match(/#(\d+)\s+"(.+?)"\s+\(([\d.,]+)\)/);if(x)h.players.push({seat:+x[1],name:short(x[2]),stack:num(x[3])})}
        if(h.dealer){const d=h.players.find(p=>p.name===h.dealer);if(d)h.buttonSeat=d.seat}
        continue}
      if((m=e.match(/^Your hand is (.+)$/i))){const c=cardsIn(m[1]);if(heroName){h.hero=heroName;h.holes[heroName]=c}else h.heroCards=c;continue}
      if((m=e.match(/^(Flop|Turn|River)\s*(\(second run\))?:?\s*(.*)$/i))){
        if(m[2])continue;street={flop:1,turn:2,river:3}[m[1].toLowerCase()];
        const br=m[3].match(/\[[^\]]+\]/g)||[];
        if(street===1)h.board=cardsIn(br[0]||m[3]);else h.board=h.board.slice(0,street+1).concat(cardsIn(br[br.length-1]||'')).slice(0,street+2);
        continue}
      if((m=e.match(/^Uncalled bet of ([\d.,]+) returned to "(.+?)"/i))){const n=short(m[2]);h.returned[n]=(h.returned[n]||0)+num(m[1]);continue}
      const who=nm(e);if(!who)continue;
      const rest=e.replace(/^".+?"\s*/,'');
      if((m=rest.match(/^posts a (small|big) blind of ([\d.,]+)/i))){
        const a=num(m[2]);h.actions.push({street:0,name:who,type:'post',amount:a,blind:m[1].toLowerCase()==='small'?'sb':'bb'});
        if(m[1].toLowerCase()==='small')h.sb=h.sb||a;else h.bb=h.bb||a;continue}
      if((m=rest.match(/^posts a (?:missing|missed) .*? of ([\d.,]+)/i))){h.actions.push({street:0,name:who,type:'ante',amount:num(m[1])});continue}
      if((m=rest.match(/^posts a straddle of ([\d.,]+)/i))){h.actions.push({street:0,name:who,type:'post',amount:num(m[1]),blind:'straddle'});continue}
      if((m=rest.match(/^posts an ante of ([\d.,]+)/i))){h.actions.push({street:0,name:who,type:'ante',amount:num(m[1])});continue}
      const allin=/all in/i.test(rest);
      // En PokerNow "calls X" y "bets X" indican el total apostado en la calle, igual que "raises to X"
      if((m=rest.match(/^raises to ([\d.,]+)/i))){h.actions.push({street,name:who,type:'raise',to:num(m[1]),allin});continue}
      if((m=rest.match(/^calls ([\d.,]+)/i))){h.actions.push({street,name:who,type:'call',to:num(m[1]),allin});continue}
      if((m=rest.match(/^bets ([\d.,]+)/i))){h.actions.push({street,name:who,type:'bet',to:num(m[1]),allin});continue}
      if(/^checks/i.test(rest)){h.actions.push({street,name:who,type:'check'});continue}
      if(/^folds/i.test(rest)){h.actions.push({street,name:who,type:'fold'});continue}
      if((m=rest.match(/^shows a (.+?)\.?$/i))){h.shown[who]=cardsIn(m[1]);h.holes[who]=h.shown[who];continue}
      if((m=rest.match(/^collected ([\d.,]+)/i))){h.won[who]=(h.won[who]||0)+num(m[1]);continue}
    }
    if(h&&h.actions.length&&!h.skip)hands.push(h);
    for(const x of hands){if(!x.bb)x.bb=1;if(!x.sb)x.sb=x.bb/2}
    return hands;
  }
  function detect(text){
    if(/-- starting hand #/i.test(text))return'pokernow';
    if(/Hand #[\w-]+\s*:/i.test(text))return'pokerstars';
    return null;
  }
  function parse(text,opt){
    const kind=detect(text);
    if(kind==='pokernow')return{kind,hands:parsePokerNow(text,opt)};
    if(kind==='pokerstars')return{kind,hands:parseStars(text,opt)};
    return{kind:null,hands:[]};
  }

  // ---------- Repetición de la mano: estado de cada decisión ----------
  function positionsOf(h){
    const seats=h.players.map(p=>p.seat).sort((a,b)=>a-b),n=seats.length;
    let bi=seats.indexOf(h.buttonSeat);
    if(bi<0){ // sin botón: se deduce de la ciega pequeña
      const sb=h.actions.find(a=>a.blind==='sb'),p=sb&&h.players.find(x=>x.name===sb.name);
      bi=p?(seats.indexOf(p.seat)-(n===2?0:1)+n)%n:0}
    const names=ADV.tablePositions(n),pos={};
    for(let k=0;k<n;k++){const seat=seats[(bi+k)%n],pl=h.players.find(p=>p.seat===seat);pos[pl.name]=names[k]}
    return pos;
  }
  function replay(h){
    const pos=positionsOf(h),stack={},inv={},folded=new Set(),vol=new Set(),dec=[];
    h.players.forEach(p=>{stack[p.name]=p.stack;inv[p.name]=0});
    let pot=0,street=-1,bets={},cur=0,raises=0,limpers=0,preAgg=null,preRaises=0,streetAgg=0;
    const put=(n,a)=>{a=Math.max(0,Math.min(a,stack[n]??a));stack[n]=(stack[n]??0)-a;inv[n]=(inv[n]||0)+a;pot+=a;bets[n]=(bets[n]||0)+a};
    for(const a of h.actions){
      if(a.street!==street){if(a.street>0){bets={};cur=0;streetAgg=0}street=a.street}
      if(!(a.name in stack)){stack[a.name]=0;inv[a.name]=0}
      if(a.type==='ante'){const x=Math.min(a.amount,stack[a.name]);stack[a.name]-=x;inv[a.name]+=x;pot+=x;continue}
      if(a.type==='post'){put(a.name,a.amount);cur=Math.max(cur,bets[a.name]);continue}
      const toCall=Math.max(0,cur-(bets[a.name]||0));
      // Preflop cuentan como rivales los que ya han metido fichas voluntariamente; después, los que siguen en la mano
      const others=street===0?[...vol].filter(n=>n!==a.name).length:h.players.filter(p=>p.name!==a.name&&!folded.has(p.name)).length;
      dec.push({name:a.name,street,pos:pos[a.name],type:a.type,toCall,pot,stack:stack[a.name],raises:street===0?raises:streetAgg,limpers,preRaises,
        preAgg,board:h.board.slice(0,street===0?0:street+2),others,players:h.players.length,bb:h.bb});
      if(a.type==='fold')folded.add(a.name);
      else if(a.type==='call'){const amt=a.to!=null?a.to-(bets[a.name]||0):a.amount;put(a.name,amt);if(street===0){vol.add(a.name);if(raises===0)limpers++}}
      else if(a.type==='bet'||a.type==='raise'){
        const to=a.to!=null?a.to:(bets[a.name]||0)+a.amount;put(a.name,to-(bets[a.name]||0));cur=Math.max(cur,bets[a.name]);
        if(street===0){raises++;preAgg=a.name;preRaises=raises;vol.add(a.name)}else streetAgg++}
    }
    for(const n in h.returned){if(n in stack){stack[n]+=h.returned[n];inv[n]-=h.returned[n];pot-=h.returned[n]}}
    const live=h.players.filter(p=>!folded.has(p.name)).map(p=>p.name);
    const net={};h.players.forEach(p=>net[p.name]=(h.won[p.name]||0)-(inv[p.name]||0));
    return{pos,dec,net,showdown:live.length>=2?live:[],sawFlop:new Set(h.actions.filter(a=>a.street>=1).map(a=>a.name)),preAgg};
  }

  // ---------- Estadísticas por jugador ----------
  function blank(name){return{name,hands:0,vpip:0,pfr:0,threeOpp:0,three:0,agg:0,cal:0,fold:0,chk:0,sawFlop:0,wtsd:0,wsd:0,netBB:0,net:0,byPos:{}}}
  function computeStats(hands){
    const S={};
    for(const h of hands){
      const r=replay(h);
      for(const p of h.players){const s=S[p.name]=S[p.name]||blank(p.name);s.hands++;const ps=r.pos[p.name];
        const bp=s.byPos[ps]=s.byPos[ps]||{hands:0,netBB:0};bp.hands++;bp.netBB+=r.net[p.name]/h.bb;s.netBB+=r.net[p.name]/h.bb;s.net+=r.net[p.name];
        const d=r.dec.filter(x=>x.name===p.name),pre=d.filter(x=>x.street===0);
        if(pre.some(x=>x.type==='call'||x.type==='raise'||x.type==='bet'))s.vpip++;
        if(pre.some(x=>x.type==='raise'||x.type==='bet'))s.pfr++;
        const o=pre.find(x=>x.raises===1);if(o){s.threeOpp++;if(o.type==='raise')s.three++}
        for(const x of d)if(x.street>0){if(x.type==='bet'||x.type==='raise')s.agg++;else if(x.type==='call')s.cal++;else if(x.type==='fold')s.fold++;else s.chk++}
        if(r.sawFlop.has(p.name))s.sawFlop++;
        if(r.showdown.includes(p.name)){s.wtsd++;if((h.won[p.name]||0)>0)s.wsd++}
      }
    }
    for(const k in S){const s=S[k];s.vpipPct=s.vpip/s.hands;s.pfrPct=s.pfr/s.hands;s.threeBet=s.threeOpp?s.three/s.threeOpp:0;
      s.af=s.cal?s.agg/s.cal:s.agg?Infinity:0;s.afq=(s.agg+s.cal+s.fold)?s.agg/(s.agg+s.cal+s.fold):0;
      s.wtsdPct=s.sawFlop?s.wtsd/s.sawFlop:0;s.wsdPct=s.wtsd?s.wsd/s.wtsd:0;s.bb100=s.netBB/s.hands*100}
    return S;
  }
  const asProfile=s=>s?ADV.profileFromStats({name:s.name,hands:s.hands,vpip:s.vpipPct,pfr:s.pfrPct,threeBet:s.threeBet}):null;

  // ---------- Errores por mano ----------
  const cat=a=>a==='fold'?'fold':a==='check'?'check':a==='call'?'call':'raise';
  const ACT={fold:'se retira',check:'pasa',call:'paga',raise:'sube',bet:'apuesta'};
  function analyzeHand(h,stats,who){
    const r=replay(h),out=[];
    for(const d of r.dec){
      if(who&&d.name!==who)continue;
      const hole=h.holes[d.name];if(!hole||hole.length!==2)continue;
      const preflopAction=d.street===0?(d.raises===0?(d.limpers?'limp':'nadie'):d.raises===1?'subida':d.raises===2?'3bet':'4bet'):undefined;
      const oppName=r.preAgg&&r.preAgg!==d.name?r.preAgg:(h.players.find(p=>p.name!==d.name)||{}).name;
      const prof=asProfile(stats&&stats[oppName])||ADV.PROFILES.desconocido;
      const line=d.street===0?undefined:r.preAgg===d.name?'yoSubo':!r.preAgg?'limp':d.preRaises>=2?'tresBet':'rivalSube';
      let adv;
      try{adv=ADV.advise({hole:hole,board:d.board,position:d.pos,players:d.players,bb:1,pot:d.pot/d.bb,toCall:d.toCall/d.bb,stack:Math.max(0.01,d.stack/d.bb),
        opponents:Math.max(1,d.others),preflopAction,limpers:d.limpers,preflopLine:line,facingRaise:d.street>0&&d.raises>=2&&d.toCall>0,profile:prof,iters:700})}catch(e){continue}
      const act=cat(d.type),rec=adv.action==='allin'?(d.toCall>=d.stack?'call':'raise'):cat(adv.action);
      if(act===rec||(act==='check'&&rec==='fold')||(act==='fold'&&rec==='check'))continue;
      let sev=null,msg='',loss=null;
      const pre=d.street===0;
      if(act==='fold'&&(rec==='call'||rec==='raise')&&adv.clear){
        if(!pre&&adv.evCall!=null){loss=adv.evCall;sev=loss>3?'alta':loss>1?'media':'baja'}else sev=adv.p<=0.08?'alta':'media';
        msg=pre?`Se retira con ${clsName(cls(hole[0],hole[1]))}, que está dentro del rango para ${rec==='raise'?'subir':'pagar'}.`:`Se retira con ${Math.round(adv.eq*100)}% de equidad cuando necesitaba ${Math.round(adv.need*100)}%.`}
      else if(act==='call'&&rec==='fold'&&adv.clear){
        if(!pre&&adv.evCall!=null){loss=-adv.evCall;sev=loss>3?'alta':loss>1?'media':'baja'}else sev='media';
        msg=pre?`Paga con ${clsName(cls(hole[0],hole[1]))} (top ${Math.round(adv.p*100)}%) sin equidad suficiente frente a la subida.`:`Paga con ${Math.round(adv.eq*100)}% de equidad cuando necesitaba ${Math.round(adv.need*100)}%.`}
      else if(act==='raise'&&rec==='fold'&&pre&&adv.clear){sev=adv.p>0.6?'alta':'media';msg=`Sube con ${clsName(cls(hole[0],hole[1]))} (top ${Math.round(adv.p*100)}%), muy fuera del rango de ${d.pos}.`}
      else if(act==='raise'&&rec==='fold'&&!pre&&d.toCall>0&&adv.eq<adv.need-0.15){sev='baja';msg=`Sube con solo ${Math.round(adv.eq*100)}% de equidad: es un farol caro, revisa si el rival se retira a menudo.`}
      else if(act==='call'&&pre&&d.raises===0&&rec==='fold'){sev='baja';msg=`Entra pagando (limp) con ${clsName(cls(hole[0],hole[1]))} fuera de rango; mejor subir o retirarse.`}
      else if(act==='check'&&rec==='raise'&&!pre&&adv.eq>0.8){sev='baja';msg=`Pasa con ${Math.round(adv.eq*100)}% de equidad: pierde valor, apostar cobra a manos peores.`}
      else if(act==='call'&&rec==='raise'&&adv.eq>0.82){sev='baja';msg=`Solo paga con ${Math.round(adv.eq*100)}% de equidad: subir cobraría más.`}
      if(!sev)continue;
      out.push({hand:h.id,name:d.name,street:['Preflop','Flop','Turno','River'][d.street],pos:d.pos,cards:hole.map(ADV.cardTxt).join(' '),board:d.board.map(ADV.cardTxt).join(' '),
        actual:ACT[d.type]||d.type,advice:adv.label,severity:sev,lossBB:loss,msg,reasons:adv.reasons});
    }
    return out;
  }
  function analyze(hands,who){
    const stats=computeStats(hands),errors=[];
    for(const h of hands)errors.push(...analyzeHand(h,stats,who));
    return{stats,errors};
  }
  return{parse,detect,parseStars,parsePokerNow,computeStats,analyze,analyzeHand,replay,positionsOf,asProfile,csvRows};
})();
