const test=require('node:test'),assert=require('node:assert/strict');
const {ADV}=require('./load.js');
const base={bb:20,stack:2000,players:6};
const A=o=>ADV.advise(Object.assign({},base,o));

test('parseCard acepta letras y símbolos',()=>{
  assert.equal(ADV.parseCard('As'),ADV.parseCard('A♠'));
  assert.equal(ADV.parseCard('10h'),ADV.parseCard('T♥'));
  assert.equal(ADV.parseCard('Xx'),-1);
});
test('preflop: AA abre desde UTG y 72o se retira',()=>{
  assert.equal(A({hole:['Ah','Ad'],position:'UTG',toCall:20}).action,'raise');
  assert.equal(A({hole:['7c','2d'],position:'UTG',toCall:20}).action,'fold');
});
test('preflop: el tamaño de apertura es 2,5 bb en fichas',()=>{
  const r=A({hole:['Ks','Qs'],position:'CO',toCall:20});
  assert.equal(r.action,'raise');assert.equal(r.amount,50);
});
test('preflop: BB pasa gratis con mano mala',()=>{
  assert.equal(A({hole:['7c','2d'],position:'BB',toCall:0}).action,'check');
});
test('preflop: ante subida, AA hace 3-bet y 72o se retira',()=>{
  assert.equal(A({hole:['As','Ac'],position:'BTN',preflopAction:'subida',toCall:60}).action,'raise');
  assert.equal(A({hole:['7c','2d'],position:'BTN',preflopAction:'subida',toCall:60}).action,'fold');
});
test('preflop: stack corto juega a all-in o retirarse',()=>{
  const r=A({hole:['Ah','Jh'],position:'BTN',toCall:20,stack:200});
  assert.equal(r.action,'allin');
});
test('postflop: nuts sin apuesta -> apostar; aire ante gran apuesta -> retirarse',()=>{
  assert.match(A({hole:['Ah','Ad'],board:['As','Ac','7d'],pot:120,toCall:0,preflopLine:'yoSubo'}).action,/bet|allin/);
  assert.equal(A({hole:['7c','2d'],board:['Ks','Qh','Jd'],pot:200,toCall:200,preflopLine:'rivalSube'}).action,'fold');
});
test('postflop: proyecto de color con buen precio paga',()=>{
  const r=A({hole:['Ah','5h'],board:['Kh','9h','2c'],pot:300,toCall:50,preflopLine:'rivalSube'});
  assert.ok(['call','raise','allin'].includes(r.action),r.action);
  assert.ok(r.outs>=9);
});
test('la recomendación trae razonamiento con equidad y odds',()=>{
  const r=A({hole:['Qh','Qd'],board:['Ks','7h','2c'],pot:200,toCall:100,preflopLine:'rivalSube'});
  assert.ok(r.reasons.some(x=>/Odds del bote/.test(x)));assert.ok(r.eq>0&&r.eq<1);assert.ok(r.need>0.3&&r.need<0.36);
});
test('es determinista para la misma entrada',()=>{
  const i={hole:['Jh','Th'],board:['9h','8c','2d'],pot:100,toCall:60};
  assert.equal(A(i).eq,A(i).eq);
});
test('errores de entrada',()=>{
  assert.throws(()=>A({hole:['Ah']}));
  assert.throws(()=>A({hole:['Ah','Ah']}));
  assert.throws(()=>A({hole:['Ah','Kd'],board:['2c','3c']}));
});
test('posiciones por tamaño de mesa',()=>{
  assert.deepEqual([...ADV.tablePositions(6)],['BTN','SB','BB','UTG','HJ','CO']);
  assert.deepEqual([...ADV.tablePositions(2)],['BTN','BB']);
  assert.equal(ADV.tablePositions(9).length,9);
});
