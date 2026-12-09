const test=require('node:test'),assert=require('node:assert/strict');
const {HH,fixture}=require('./load.js');

test('PokerStars: detecta formato, manos, ciegas, héroe y board',()=>{
  const {kind,hands}=HH.parse(fixture('pokerstars.txt'));
  assert.equal(kind,'pokerstars');assert.equal(hands.length,2);
  const h=hands[0];assert.equal(h.bb,20);assert.equal(h.sb,10);assert.equal(h.hero,'Alex');
  assert.equal(h.board.length,4);assert.equal(h.players.length,4);
  assert.equal(hands[1].board.length,5);
});
test('PokerStars: posiciones y resultado neto',()=>{
  const {hands}=HH.parse(fixture('pokerstars.txt'));
  const r=HH.replay(hands[0]);
  assert.equal(r.pos.Alex,'BTN');assert.equal(r.pos.Bea,'SB');assert.equal(r.pos.Carlos,'BB');
  // Alex invierte 180+150 y gana 690
  assert.equal(r.net.Alex,690-330);assert.equal(r.net.Dani,-330);assert.equal(r.net.Bea,-10);
  const sum=Object.values(r.net).reduce((a,b)=>a+b,0);assert.equal(sum,0);
  const r2=HH.replay(hands[1]);assert.equal(Object.values(r2.net).reduce((a,b)=>a+b,0),0);
});
test('Estadísticas: VPIP, PFR, 3-bet y showdown',()=>{
  const {hands}=HH.parse(fixture('pokerstars.txt'));
  const S=HH.computeStats(hands);
  assert.equal(S.Alex.hands,2);assert.equal(S.Alex.vpipPct,1);assert.equal(S.Alex.pfrPct,1);
  assert.equal(S.Alex.threeOpp,1);assert.equal(S.Alex.three,1);
  assert.equal(S.Bea.wtsd,1);assert.equal(S.Bea.wsd,1);
  assert.equal(S.Carlos.vpipPct,0);
  assert.ok(S.Alex.byPos.BTN.hands===1);
});
test('Errores: pagar sin odds con 72o se marca',()=>{
  const {hands}=HH.parse(fixture('pokerstars.txt'));
  const {errors}=HH.analyze(hands,'Alex');
  assert.ok(errors.some(e=>e.hand==='200000000002'),JSON.stringify(errors.map(e=>e.msg)));
  assert.ok(!errors.some(e=>e.hand==='200000000001'&&e.severity==='alta'));
});
test('PokerNow: CSV invertido, héroe por nombre y devoluciones',()=>{
  const {kind,hands}=HH.parse(fixture('pokernow.csv'),{hero:'Alex'});
  assert.equal(kind,'pokernow');assert.equal(hands.length,2);
  const [h1,h2]=hands;assert.equal(h1.id,'abc1');assert.equal(h1.bb,20);
  const r1=HH.replay(h1);assert.equal(r1.net.Alex,20);assert.equal(r1.net.Luis,-20);
  assert.equal(r1.pos.Alex,'BTN');
  assert.equal(h2.board.length,3);assert.equal(h2.holes.Alex.length,2);
  const r2=HH.replay(h2);assert.equal(r2.net.Luis,20);assert.equal(r2.net.Alex,-20);
});
test('Formato desconocido no rompe',()=>{
  assert.deepEqual(HH.parse('hola').hands.length,0);
});
