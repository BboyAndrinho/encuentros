// Comprueba que cada arma del inventario sale en los ataques (hoja PDF y combate), en singular, en plural
// y con añadidos detrás, y que salen todas las armas de los equipos iniciales.
// Uso en la consola: PRUEBA_ARMAS()  →  { casos, errores: [...], equipos: [...] }
// No guarda nada: usa personajes de mentira que no se añaden a la app.
window.PRUEBA_ARMAS = () => {
  const errores = []; let casos = 0;
  // Plurales escritos a mano, para no copiar la regla que usa la app
  const PLURAL = {
    'Hacha de mano': 'hachas de mano', 'Hacha a dos manos': 'hachas a dos manos', 'Hacha de guerra': 'hachas de guerra',
    'Daga': 'dagas', 'Jabalina': 'jabalinas', 'Lanza': 'lanzas', 'Lanza de caballería': 'lanzas de caballería', 'Hoz': 'hoces',
    'Bastón': 'bastones', 'Espadón': 'espadones', 'Espada larga': 'espadas largas', 'Espada corta': 'espadas cortas',
    'Garrote grande': 'garrotes grandes', 'Garrote': 'garrotes', 'Martillo ligero': 'martillos ligeros', 'Maza': 'mazas',
    'Arco corto': 'arcos cortos', 'Arco largo': 'arcos largos', 'Ballesta ligera': 'ballestas ligeras', 'Ballesta de mano': 'ballestas de mano',
    'Ballesta pesada': 'ballestas pesadas', 'Dardo': 'dardos', 'Cimitarra': 'cimitarras', 'Tridente': 'tridentes', 'Látigo': 'látigos',
    'Mangual': 'manguales', 'Estoque': 'estoques', 'Alabarda': 'alabardas', 'Guja': 'gujas', 'Pica': 'picas', 'Honda': 'hondas',
    'Lucero del alba': 'luceros del alba', 'Martillo de guerra': 'martillos de guerra', 'Maza a dos manos': 'mazas a dos manos',
    'Pico de guerra': 'picos de guerra', 'Cerbatana': 'cerbatanas', 'Mosquete': 'mosquetes', 'Pistola': 'pistolas'
  };
  const pjCon = (clase, inventario, maestria = []) => ({ id: 'prueba', nombre: 'Prueba', nivel: 1, fue: 16, des: 14, con: 14, int: 10, sab: 10, car: 10, conjuros: [],
    hoja: { clase, inventario, monedas: { ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 }, maestria, dotes: [], habilidades: [], equipo: [], herramientas: [] } });
  const armas = (clase, nombre, c, m) => ataquesPJ(pjCon(clase, [{ id: 'a', n: nombre, c, de: '' }], m)).filter(x => x.arma);
  const revisar = (nombre, c, arma, verNombre, mas = 0) => {
    casos++;
    const r = armas('guerrero', nombre, c, [arma.nombre]);
    if (r.length !== 1 || r[0].arma !== arma) { errores.push(`«${nombre}» → ${r.map(x => x.arma.nombre).join(', ') || 'no sale'} (esperada ${arma.nombre})`); return; }
    if (r[0].nombre !== verNombre) errores.push(`«${nombre}» se muestra como «${r[0].nombre}»`);
    if (!r[0].maestria) errores.push(`«${nombre}» sin su maestría`);
    if (mas && r[0].bono !== armas('guerrero', arma.nombre, 1, [])[0].bono.replace(/\d+/, x => +x + mas)) errores.push(`«${nombre}» con ataque ${r[0].bono}`);
  };
  for (const a of CR.armas) {
    revisar(a.nombre, 1, a, a.nombre); revisar(a.nombre + ' +1', 1, a, a.nombre + ' +1', 1); revisar(a.nombre + ' de plata', 1, a, a.nombre + ' de plata');
    const p = PLURAL[a.nombre]; if (!p) continue;
    const P = p[0].toUpperCase() + p.slice(1);
    revisar(P, 4, a, a.nombre); revisar(P + ' +2', 2, a, a.nombre + ' +2', 2);
  }
  // La misma arma apuntada en singular y en plural sale una sola vez; con «+1» es otra distinta
  casos++; const dag = ataquesPJ(pjCon('guerrero', ['Daga', 'Dagas', 'Daga +1'].map((n, i) => ({ id: 'd' + i, n, c: 2, de: '' })))).filter(x => x.arma).map(x => x.nombre).join();
  if (dag !== 'Daga,Daga +1') errores.push('Dagas repetidas: ' + dag);
  // Las armas con maestría salen siempre, una vez, las lleve o no
  for (const [inv, esp] of [[[], 'Hacha a dos manos,Hacha de mano'], [['Hachas de mano'], 'Hacha de mano,Hacha a dos manos'], [['Hacha de mano +1', 'Lanza'], 'Hacha de mano +1,Lanza,Hacha a dos manos']]) {
    casos++; const r = ataquesPJ(pjCon('barbaro', inv.map((n, i) => ({ id: 'm' + i, n, c: 1, de: '' })), ['Hacha a dos manos', 'Hacha de mano'])).filter(x => x.arma);
    if (r.map(x => x.nombre).join() !== esp) errores.push(`Con maestría y llevando ${inv.join(', ') || 'nada'}: ${r.map(x => x.nombre).join()}`);
    if (r.some(x => x.maestria !== /hacha/i.test(x.nombre) || x.notas.includes('Maestría: ' + x.arma.maestria) !== x.maestria || /Sin maestría/.test(x.notas) === x.maestria)) errores.push('maestría mal marcada: ' + inv.join());
  }
  // Lo que no es un arma no debe salir
  for (const n of ['Flechas', 'Aljaba', 'Paquete de explorador', 'Cuerda', 'Hacha', 'Raciones (1 día)', 'Libro de conjuros', 'Mochila', 'Herramientas de ladrón', 'Canalizador druídico (bastón)', 'Virotes', 'Escudo']) {
    casos++; const r = armas('guerrero', n, 1); if (r.length) errores.push(`«${n}» sale como ${r[0].arma.nombre}`);
  }
  // Equipos iniciales: cada trozo que nombra un arma (en singular o plural) tiene que dar un ataque
  const equipos = [], formas = CR.armas.flatMap(a => [[norm(a.nombre), a], ...(PLURAL[a.nombre] ? [[norm(PLURAL[a.nombre]), a]] : [])]);
  for (const o of [...CR.clases, ...CR.trasfondos]) for (const [k, txt] of Object.entries(o.equipoOpciones || {})) {
    const esp = trocearEquipo(txt).map(t => norm(t).replace(/^\d+\s+/, '')).map(t => (formas.find(f => f[0] === t) || [])[1]).filter(Boolean);
    const inv = equipoAInventario([[txt, '']], []).items, hay = ataquesPJ(pjCon('guerrero', inv)).filter(x => x.arma);
    casos++; if (esp.length) equipos.push(`${o.nombre} ${k}: ${hay.map(x => x.nombre).join(', ')}`);
    if (esp.map(a => a.nombre).sort().join() !== hay.map(x => x.arma.nombre).sort().join()) errores.push(`Equipo de ${o.nombre} (${k}): salen ${hay.map(x => x.arma.nombre).join(', ') || 'ninguna'}; esperadas ${esp.map(a => a.nombre).join(', ')}`);
  }
  return { casos, errores, equipos, sinPlural: CR.armas.filter(a => !PLURAL[a.nombre]).map(a => a.nombre) };
};
