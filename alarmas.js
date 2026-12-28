/* TechCRA · Lógica de alarmas, sin interfaz. AGPL-3.0.
   Se carga con <script> en el navegador y con require() en las pruebas (node --test). */
(function (root) {
'use strict';

/* Código = calificador + código Contact ID: 1xxx evento nuevo, 3xxx restauración (en 401, 1 = desarme y 3 = armado). */
const CODES = {
  1130: ['Robo', 'alarm'], 1120: ['Pánico', 'alarm'], 1121: ['Coacción', 'alarm'], 1110: ['Incendio', 'alarm'], 1137: ['Sabotaje', 'alarm'],
  1301: ['Fallo 220V', 'aver'], 1302: ['Batería baja', 'aver'], 1350: ['Fallo de comunicación', 'com'],
  3130: ['Restauración de robo', 'ok'], 3120: ['Restauración de pánico', 'ok'], 3121: ['Restauración de coacción', 'ok'], 3110: ['Restauración de incendio', 'ok'],
  3137: ['Restauración de sabotaje', 'ok'], 3301: ['Restauración de 220V', 'ok'], 3302: ['Restauración de batería', 'ok'], 3350: ['Restauración de comunicación', 'ok'],
  1401: ['Desarme', 'ok'], 3401: ['Armado', 'ok'], 1602: ['Test periódico', 'ok'], 1999: ['Operador', 'proc']
};
const PRI = {1120: 1, 1121: 1, 1110: 1, 1130: 2, 1137: 3, 1301: 5, 1302: 7, 1350: 7};
const VENTANA = 30 * 6e4;

/* Un código que no conocemos nunca se descarta: entra en cola para que lo mire una persona. */
function define(c) {
  if (!Object.hasOwn(CODES, c)) {
    const rest = String(c)[0] === '3';
    CODES[c] = [(rest ? 'Restauración sin definir ' : 'Código sin definir ') + c, rest ? 'ok' : 'aver'];
    if (!rest) PRI[c] = 3;
  }
  return CODES[c];
}

const log = (s, c, d, u) => { s.events.unshift(Object.freeze({t: new Date(), c, d, u: u || 'OP1'})); };
const tOn = s => !!s.test && (!s.test.until || s.test.until > Date.now());
function endTest(s, m) { if (s.test) { log(s, 1999, 'FIN DE PRUEBAS - ' + m); s.test = null; } }

const zona = d => { const m = /^Z(\d+)/.exec(d); return m ? +m[1] : null; };
const abierta = s => s.st !== 'ok';
const tiene = (s, ...cs) => s.sigs.some(x => cs.includes(x.c));

/* Devuelve 'omit' (en pruebas), 'log' (solo registro), 'new' (alarma nueva), 'esc' (sube la gravedad) o 'add' (se suma a la alarma abierta). */
function signal(s, c, d, u) {
  c = +c;
  if (s.test && !tOn(s)) endTest(s, 'tiempo agotado');
  const ty = define(c)[1], T = s.test, z = zona(d),
    om = !!T && T.types.includes(c === 3401 || c === 1401 ? 'arm' : String(c)) && (T.scope === 'a' || (z !== null && T.zones.includes(z - 1)));
  log(s, c, om ? d + ' · OMITIDA (en pruebas: ' + T.reason + ')' : d, u || 'SYS');
  if (om) return 'omit';
  if (ty === 'ok') {
    if (abierta(s) && String(c)[0] === '3') s.sigs.forEach(x => { if (x.c === c - 2000 && zona(x.d) === z) x.r = true; });
    return 'log';
  }
  const sig = {c, d, t: new Date(), r: false}, p = PRI[c];
  if (!abierta(s)) {
    Object.assign(s, {st: ty, ev: [c, d], pri: p, at: sig.t, vw: false, sigs: [sig], done: {}, conf: null, nu: 0, susp: null});
    return 'new';
  }
  const eraAlarma = tiene(s, 1120, 1121, 1110, 1130, 1137), sube = p < s.pri;
  s.sigs.push(sig);
  if (s.st === 'susp') {
    s.susp = null;
    s.st = define(s.ev[0])[1];
    log(s, 1999, 'SUSPENSIÓN TERMINADA por señal nueva', 'SYS');
  }
  if (sube) {
    log(s, 1999, 'ALARMA ESCALADA - de ' + CODES[s.ev[0]][0] + ' (prioridad ' + s.pri + ') a ' + CODES[c][0] + ' (prioridad ' + p + ')', 'SYS');
    Object.assign(s, {ev: [c, d], pri: p, at: sig.t});
    if (s.st !== 'proc') s.st = ty;
  }
  /* Lo hecho para una avería (por ejemplo, llamar por una batería) no vale para una alarma. */
  if (ty === 'alarm' && !eraAlarma) s.done = {};
  s.nu++;
  s.vw = false;
  return sube ? 'esc' : 'add';
}

/* Alarma confirmada según la Orden INT/316/2011. Pendiente de validar con asesoría.
   Art. 7: tres detectores distintos en 30 min. Art. 12.2 (grados 3 y 4): tres señales de al menos dos detectores, con tres instalados.
   Art. 12.3: detector y pérdida de una vía, con doble vía. Art. 12.4: pulsador o coacción. */
function verif(s) {
  if (!abierta(s)) return null;
  if (s.conf) return s.conf;
  if (tiene(s, 1121)) return {m: 'Código de coacción', art: '12.4'};
  if (tiene(s, 1120)) return {m: 'Pulsador de atraco', art: '12.4'};
  const y = (s.sys || []).find(x => x.tipo === 'Intrusión' && x.estado === 'Activo'), g = y ? +y.grado || 2 : 2,
    r = s.sigs.filter(x => x.c === 1130 && zona(x.d) !== null).sort((a, b) => a.t - b.t);
  for (const a of r) {
    const w = r.filter(b => b.t >= a.t && b.t - a.t <= VENTANA), n = new Set(w.map(x => zona(x.d))).size;
    if (n >= 3) return {m: 'Secuencial: ' + n + ' detectores en 30 min', art: '7'};
    if (g >= 3 && w.length >= 3 && n >= 2 && s.z.split('|').length >= 3) return {m: 'Secuencial grado ' + g + ': ' + w.length + ' señales de ' + n + ' detectores en 30 min', art: '12.2'};
  }
  if (tiene(s, 1130) && tiene(s, 1350) && y && y.vias.length >= 2) return {m: 'Detector y pérdida de una vía de comunicación', art: '12.3'};
  return null;
}

/* Patrón de acción según las señales recibidas. Cada paso tiene id propio para no perder lo hecho si el patrón cambia. */
function pasos(s) {
  const p = [], alarma = tiene(s, 1120, 1121, 1110, 1130, 1137), coac = tiene(s, 1121), urg = coac || tiene(s, 1120),
    pol = {id: 'pol', k: 'emer', x: 'AVISAR A POLICÍA' + (verif(s) ? '' : ' (si se confirma)')};
  if (alarma && s.cams) p.push({id: 'vid', k: 'vid', x: 'VERIFICAR CÁMARAS DEL ABONADO'});
  if (tiene(s, 1110)) p.push({id: 'bom', k: 'emer', x: 'AVISAR A BOMBEROS / 112'});
  if (urg) p.push(pol);
  if (!coac) s.c.slice(0, 3).forEach((c, i) => p.push({id: 'c' + i, k: 'call', i, x: 'LLAMAR A ' + c[0].toUpperCase() + ' (' + c[1] + ') AL ' + c[2]}));
  if (!urg && tiene(s, 1130, 1137)) p.push(pol);
  if (alarma) p.push({id: 'acu', k: 'acu', x: 'AVISAR A SERVICIO DE ACUDA / VIGILANTE'});
  else p.push({id: 'tec', k: 'tec', x: 'AVISAR AL SERVICIO TÉCNICO'});
  p.push({id: 'res', k: 'res', x: 'REGISTRAR RESOLUCIÓN'});
  return p;
}
const siguiente = s => pasos(s).find(p => !s.done[p.id]);
const pendientes = s => pasos(s).filter(p => p.id !== 'res' && !s.done[p.id]);

/* Motivo por el que no se puede cerrar todavía, o '' si se puede. */
function bloqueo(s) {
  if (!abierta(s)) return 'No hay alarma activa';
  if (s.pri <= 2 && s.st !== 'proc') return 'Prioridad alta: toma la alarma antes de cerrarla';
  if (tiene(s, 1110) && !s.done.bom) return 'Registra antes el aviso a bomberos, o por qué no procede';
  if (verif(s) && !s.done.pol && pasos(s).some(p => p.id === 'pol')) return 'Alarma confirmada: registra antes el aviso a policía';
  return '';
}
function cerrar(s) { Object.assign(s, {st: 'ok', done: {}, nu: 0, susp: null, conf: null}); }

const cola = S => S.filter(s => s.st !== 'ok' && s.st !== 'susp').sort((a, b) => a.pri - b.pri || a.at - b.at);

/* Una celda que empieza por = + - @ se ejecutaría como fórmula en Excel. */
const celda = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
function csv(S) {
  const f = S.flatMap(s => s.events.map(e => [e.t, s.id, s.n, e.c, define(e.c)[0], e.d, e.u])).sort((a, b) => a[0] - b[0]);
  return [['Fecha (UTC)', 'Abonado', 'Nombre', 'Código', 'Evento', 'Detalle', 'Usuario'], ...f.map(r => [r[0].toISOString(), ...r.slice(1)])].map(r => r.map(celda).join(';')).join('\r\n');
}

const api = {CODES, PRI, define, log, tOn, endTest, zona, tiene, signal, verif, pasos, siguiente, pendientes, bloqueo, cerrar, cola, csv};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CRA = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
