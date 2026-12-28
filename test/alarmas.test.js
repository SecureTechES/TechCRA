const test = require('node:test'), assert = require('node:assert/strict');
const A = require('../alarmas.js');

const abonado = (o = {}) => ({
  id: '1', n: 'Prueba', st: 'ok', ev: [1602, ''], pri: 0, at: new Date(), done: {}, sigs: [], nu: 0, conf: null, susp: null, test: null, cams: 2, events: [],
  z: 'Puerta|Salón|Pasillo|Garaje', c: [['Ana', 'Titular', '600'], ['Luis', 'Vecino', '601']],
  sys: [{tipo: 'Intrusión', estado: 'Activo', grado: 2, vias: [{}, {}]}], ...o});
const ids = s => A.pasos(s).map(p => p.id);

test('un robo escala una avería abierta y descarta lo hecho para la avería', () => {
  const s = abonado();
  assert.equal(A.signal(s, 1301, 'Fallo 220V'), 'new');
  s.vw = true; s.done.c0 = {};
  assert.equal(A.signal(s, 1130, 'Z01 Puerta'), 'esc');
  assert.deepEqual([s.st, s.pri, s.ev[0], s.vw, s.sigs.length], ['alarm', 2, 1130, false, 2]);
  assert.deepEqual(s.done, {});
});
test('en gestión: la señal grave sube la prioridad, avisa y conserva los pasos', () => {
  const s = abonado();
  A.signal(s, 1130, 'Z01 Puerta'); s.st = 'proc'; s.done.vid = {r: 'x'};
  assert.equal(A.signal(s, 1120, 'Z02 Salón'), 'esc');
  assert.deepEqual([s.st, s.pri, s.nu], ['proc', 1, 1]);
  assert.ok(s.done.vid);
});
test('una señal menos grave se suma sin rebajar la alarma', () => {
  const s = abonado();
  A.signal(s, 1130, 'Z01 Puerta');
  assert.equal(A.signal(s, 1302, 'Batería'), 'add');
  assert.deepEqual([s.ev[0], s.pri, s.st], [1130, 2, 'alarm']);
});
test('una señal nueva reactiva la suspendida, limpia la suspensión y conserva la más grave', () => {
  const s = abonado();
  A.signal(s, 1130, 'Z01 Puerta'); s.susp = {prev: 'alarm'}; s.st = 'susp';
  A.signal(s, 1302, 'Batería');
  assert.deepEqual([s.st, s.susp, s.ev[0]], ['alarm', null, 1130]);
  assert.ok(s.events.some(e => /SUSPENSIÓN TERMINADA/.test(e.d)));
});
test('en pruebas se omite lo elegido, solo en su zona y hasta que caduca', () => {
  const s = abonado({test: {types: ['1130'], scope: 'z', zones: [0], until: Date.now() + 1e4, reason: 'v'}});
  assert.equal(A.signal(s, 1130, 'Z01 Puerta'), 'omit');
  assert.equal(s.st, 'ok');
  assert.equal(A.signal(s, 1130, 'Z02 Salón'), 'new');
  const t = abonado({test: {types: ['1130'], scope: 'a', zones: [], until: Date.now() - 1, reason: 'v'}});
  assert.equal(A.signal(t, 1130, 'Z01 Puerta'), 'new');
  assert.equal(t.test, null);
});
test('un código desconocido entra en cola, no se pierde', () => {
  const s = abonado();
  assert.equal(A.signal(s, 1777, 'Z01'), 'new');
  assert.deepEqual([s.st, s.pri], ['aver', 3]);
});
test('la restauración marca su zona y no cierra la alarma', () => {
  const s = abonado();
  A.signal(s, 1130, 'Z01 Puerta'); A.signal(s, 1130, 'Z02 Salón'); A.signal(s, 3130, 'Z01 Puerta');
  assert.deepEqual(s.sigs.map(x => x.r), [true, false]);
  assert.equal(s.st, 'alarm');
});
test('verificación secuencial: tres zonas distintas en 30 minutos', () => {
  const s = abonado();
  A.signal(s, 1130, 'Z01 a'); A.signal(s, 1130, 'Z02 b'); A.signal(s, 1130, 'Z02 b');
  assert.equal(A.verif(s), null, 'grado 2 con dos detectores no confirma');
  s.sys[0].grado = 3; assert.equal(A.verif(s).art, '12.2'); s.sys[0].grado = 2;
  A.signal(s, 1130, 'Z03 c'); assert.equal(A.verif(s).art, '7');
  s.sigs[0].t = new Date(Date.now() - 31 * 6e4); assert.equal(A.verif(s), null, 'fuera de plazo');
});
test('pánico, coacción y pérdida de vía confirman', () => {
  for (const c of [1120, 1121]) { const s = abonado(); A.signal(s, c, 'Z01 a'); assert.equal(A.verif(s).art, '12.4'); }
  const s = abonado(); A.signal(s, 1350, 'IP'); assert.equal(A.verif(s), null);
  A.signal(s, 1130, 'Z01 a'); assert.equal(A.verif(s).art, '12.3');
  s.sys[0].vias.pop(); assert.equal(A.verif(s), null, 'con una sola vía no confirma');
});
test('el patrón depende de la señal', () => {
  const p = c => { const s = abonado(); A.signal(s, c, 'Z01 a'); return ids(s); };
  assert.deepEqual(p(1130), ['vid', 'c0', 'c1', 'pol', 'acu', 'res']);
  assert.deepEqual(p(1120), ['vid', 'pol', 'c0', 'c1', 'acu', 'res']);
  assert.deepEqual(p(1121), ['vid', 'pol', 'acu', 'res'], 'coacción: no se llama a los contactos');
  assert.deepEqual(p(1110), ['vid', 'bom', 'c0', 'c1', 'acu', 'res']);
  assert.deepEqual(p(1302), ['c0', 'c1', 'tec', 'res']);
});
test('no se cierra una alarma confirmada sin registrar el aviso a policía', () => {
  const s = abonado(); A.signal(s, 1120, 'Z01 a');
  assert.match(A.bloqueo(s), /toma la alarma/); s.st = 'proc';
  assert.match(A.bloqueo(s), /policía/); s.done.pol = {};
  assert.equal(A.bloqueo(s), ''); A.cerrar(s); assert.equal(A.verif(s), null);
});
test('la cola ordena por prioridad y luego por antigüedad', () => {
  const m = (id, pri, at, st = 'alarm') => ({id, pri, at, st});
  assert.deepEqual(A.cola([m('a', 2, 5), m('b', 1, 9), m('c', 2, 1), m('d', 1, 1, 'susp')]).map(x => x.id), ['b', 'c', 'a']);
});
test('el CSV neutraliza fórmulas y escapa comillas', () => {
  const s = abonado({n: '=1+1'}); A.log(s, 1999, 'dice "hola"');
  assert.match(A.csv([s]), /"'=1\+1"/); assert.match(A.csv([s]), /"dice ""hola"""/);
});
