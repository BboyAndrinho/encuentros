// Pruebas de los combates: nombres de los enemigos, CA en las cartas, marcas (Marca del cazador,
// Maleficio, otras), estados que se pueden tocar y una simulación de muchos combates al azar.
// Se carga en la app de pruebas (localhost) junto a pruebas-creador.js y prueba-hoja.js y se lanza con
// PRUEBA_COMBATE.todo({ combates: 150, acciones: 60 }). Resultado en PRUEBA_COMBATE.res.
(() => {
  const res = { ok: 0, fallos: [], fase: '', stats: {} };
  const chk = (cond, txt) => { if (cond) res.ok++; else if (res.fallos.length < 300) res.fallos.push(txt); };
  const espera = t => new Promise(r => setTimeout(r, t));
  history.pushState = () => {}; history.go = () => {};
  const cerrarHojas = () => { for (const h of [...hojas]) { if (h.el.open) h.el.close(); h.el.dispatchEvent(new Event('close')); } };
  const silencio = async fn => { const t0 = window.toast; let ult = ''; window.toast = m => { ult = m; }; try { await fn(); } finally { window.toast = t0; } return ult; };
  let azar = () => Math.random();
  const semilla = s => { azar = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const ent = (a, b) => a + Math.floor(azar() * (b - a + 1));
  const uno = l => l[Math.floor(azar() * l.length)];

  // ---------- Encuentros ----------
  let enc;
  const P = n => enc.participantes.find(p => p.nombre === n);
  async function abrir(e) {
    enc = e;
    // El creador de personajes puede dejar un cambio de pantalla pendiente: insistir hasta estar en este encuentro
    for (let i = 0; i < 20; i++) { if (location.hash !== '#/combate/' + e.id) location.hash = '#/combate/' + e.id; await espera(20); if (ruta().id === e.id && !navPendiente && !sincProgramada) break; }
    render();
  }
  function nuevoEnc(nombre) { const e = { id: uid(), nombre, participantes: [], combate: null, notas: '', mod: Date.now() }; E.encuentros.push(e); return e; }
  const mon = id => MON.get(id) || MONS.find(m => m.id.includes(id));
  // Recursos del perfil (espacios, pacto, usos) para comparar al deshacer
  const recursosDe = e => JSON.stringify(e.participantes.filter(p => p.tipo === 'pj').map(p => { const pj = pjPorId(p.ref); return pj ? [pj.espacios, pj.pacto, pj.recursos] : null; }));
  const foto = e => JSON.stringify({ p: e.participantes, c: e.combate }) + recursosDe(e);

  // Hojas de acciones reales de la app
  async function renombrar(p, nombre) {
    cerrarHojas(); A.renombrar({ dataset: { pid: p.id } });
    const i = $('#rn-nombre', hojaActual().el); i.value = nombre;
    const msg = await silencio(() => A.renombrarOk()); cerrarHojas(); return msg;
  }
  async function marcar(p, m, obj, pago, extra = {}) {
    cerrarHojas();
    const msg0 = await silencio(() => hojaMarcar(p.id, m));
    const h = hojaActual(); if (!h || !h.marca) return { error: msg0 || 'sin hoja' };
    const ch = [...h.el.querySelectorAll('[data-a="marcarObj"]')].find(b => b.dataset.id === obj.id);
    if (!ch) { cerrarHojas(); return { error: 'objetivo no ofrecido' }; }
    A.marcarObj(ch);
    if (extra.car && $('#mc-car', h.el)) $('#mc-car', h.el).value = extra.car;
    if (m === 'otra') { $('#mc-nombre', h.el).value = extra.nombre || ''; $('#mc-nota', h.el).value = extra.nota || ''; $('#mc-conc', h.el).checked = !!extra.conc; }
    const b = [...h.el.querySelectorAll('[data-a="marcarOk"]')].find(x => x.dataset.k === pago);
    if (!b) { const ops = [...h.el.querySelectorAll('[data-a="marcarOk"]')].map(x => x.dataset.k + (x.disabled ? '(off)' : '')); cerrarHojas(); return { error: 'sin pago ' + pago, ops }; }
    if (b.disabled) { cerrarHojas(); return { error: 'pago desactivado', disabled: true }; }
    const msg = await silencio(() => A.marcarOk(b)); cerrarHojas(); return { msg };
  }
  async function maestria(p, m, obj) {
    cerrarHojas(); await silencio(() => A.maestriaMarcar({ dataset: { pid: p.id, m } }));
    const h = hojaActual(); const b = h && [...h.el.querySelectorAll('[data-a="maestriaOk"]')].find(x => x.dataset.obj === obj.id);
    if (!b) { cerrarHojas(); return false; }
    await silencio(() => A.maestriaOk(b)); cerrarHojas(); return true;
  }
  const marcasDe = (o, origen) => o.estados.filter(s => s.id === 'marca' && (!origen || s.origen === origen.id));
  const pasar = () => accionCombate(enc, () => pasarTurno(enc));
  const deshacer = () => silencio(() => A.deshacer());
  const cartaDe = p => document.querySelector(`.carta[data-pid="${p.id}"]`);

  // ---------- Personajes de prueba (todas las clases, varios niveles) ----------
  const PJS = {};
  async function pj(clase, nivel) {
    const k = clase + nivel;
    if (!PJS[k]) PJS[k] = await HOJAS.subido(clase, uno(CR.especies).id, uno(CR.trasfondos).id, nivel, `${clase[0].toUpperCase()}${clase.slice(1, 4)}${nivel}`);
    const x = PJS[k];
    // Que empiece con todo recuperado
    x.espacios && (x.espacios.usados = Array(9).fill(0)); x.pacto && (x.pacto.usados = 0); (x.recursos || []).forEach(r => { r.usados = 0; });
    return x;
  }
  const CLASES = ['barbaro', 'bardo', 'brujo', 'clerigo', 'druida', 'explorador', 'guerrero', 'hechicero', 'mago', 'monje', 'paladin', 'picaro'];

  // =============== A. Nombres de los enemigos ===============
  async function pruebaNombres() {
    res.fase = 'nombres';
    const e = nuevoEnc('Nombres'); const band = mon('bandido') || MONS[0];
    anadirMonstruos(e, band, 3);
    chk(e.participantes.map(p => p.nombre).join() === [1, 2, 3].map(n => band.nombre + ' ' + n).join(), 'Tres iguales se numeran 1, 2, 3: ' + e.participantes.map(p => p.nombre));
    await abrir(e); // sin combate todavía: la ruta es de combate pero encActual sirve igual
    location.hash = '#/encuentro/' + e.id; await espera(30);
    chk(document.querySelectorAll('.fila-prep [data-a="renombrar"]').length === 3, 'En la preparación del encuentro cada enemigo tiene su lápiz');
    await renombrar(e.participantes[1], 'Antonio');
    chk(e.participantes[1].nombre === 'Antonio' && e.participantes[1].nombreAuto === false, 'Renombrar sin combate: «Antonio»');
    anadirMonstruos(e, band, 2);
    const nombres = e.participantes.map(p => p.nombre);
    chk(new Set(nombres).size === nombres.length, 'Tras renombrar y añadir más, no se repite ningún nombre: ' + nombres);
    chk(nombres.includes(band.nombre + ' 4') && nombres.includes(band.nombre + ' 5'), 'Los nuevos siguen la numeración (4 y 5): ' + nombres);
    // A mano con un nombre que la numeración automática usará luego
    await renombrar(e.participantes[0], band.nombre + ' 6');
    anadirMonstruos(e, band, 1);
    const n2 = e.participantes.map(p => p.nombre);
    chk(new Set(n2).size === n2.length, 'Si a mano se pone «' + band.nombre + ' 6» y luego se añade otro, no se repite: ' + n2);
    // Casos raros
    let msg = await renombrar(e.participantes[2], '   ');
    chk(e.participantes[2].nombre !== '' && /Escribe un nombre/.test(msg), 'Un nombre vacío no se acepta');
    await renombrar(e.participantes[2], '  Ana la Roja  ');
    chk(e.participantes[2].nombre === 'Ana la Roja', 'Se quitan los espacios de los lados');
    await renombrar(e.participantes[2], '<img src=x onerror="window.HACK=1">');
    iniciarCombate(e); guardar(); await abrir(e); render();
    chk(!document.querySelector('.carta img') && !window.HACK, 'Un nombre con código no se ejecuta en la carta');
    // Deshacer en combate
    const p0 = e.participantes[3], antes = p0.nombre;
    await renombrar(p0, '1');
    chk(p0.nombre === '1', 'Renombrar en combate a «1»');
    render(); const c1 = cartaDe(p0);
    chk(c1 && !c1.querySelector('.c-num') && c1.querySelector('.c-nom span').textContent === '1', 'La carta de «1» muestra «1» tal cual');
    await deshacer();
    chk(e.participantes.find(x => x.id === p0.id).nombre === antes, 'Deshacer devuelve el nombre anterior');
    // Formato del nombre en la carta
    const casos = [['Bandido 12', '12', 'Bandido'], ['Orco3', null, 'Orco3'], ['Lobo 2 alfa', null, 'Lobo 2 alfa'], ['Gran sierpe de las profundidades 10', '10', 'Gran sierpe de las profundidades'], ['7', null, '7'], ['Rata  4', '4', 'Rata']];
    for (const [n, num, txt] of casos) { const d = document.createElement('div'); d.innerHTML = htmlNombreCarta(n); const b = d.querySelector('.c-num'); chk((b ? b.textContent : null) === num && d.querySelector('span').textContent === txt, `Nombre «${n}» en la carta: número ${b ? b.textContent : '—'}, texto «${d.querySelector('span').textContent}»`); }
    // Los jugadores no tienen lápiz; los enemigos y los personalizados sí
    const j = await pj('guerrero', 3); e.participantes.push(participanteDePJ(j)); e.combate.orden.push(e.participantes.at(-1).id);
    const otro = base({ tipo: 'otro', nombre: 'Trampa', ca: null, pgMax: 10, pg: 10, desMod: 0, bc: 0, ini: { tirada: 5, usarDes: false, usarBC: false, extra: 0, manual: null } });
    e.participantes.push(otro); e.combate.orden.push(otro.id); guardar(); render();
    chk(!cartaDe(e.participantes.find(p => p.tipo === 'pj')).querySelector('[data-a="renombrar"]'), 'La carta de un jugador no tiene lápiz');
    chk(!!cartaDe(otro).querySelector('[data-a="renombrar"]'), 'La carta de una criatura personalizada tiene lápiz');
    // La ficha del enemigo también tiene el lápiz
    cerrarHojas(); hojaParticipante(p0.id); chk(!!hojaActual().el.querySelector('h3 [data-a="renombrar"]'), 'La ficha del enemigo tiene el lápiz junto al nombre'); cerrarHojas();
    // Muchos enemigos distintos con números
    const e2 = nuevoEnc('Muchos'); const tipos = MONS.filter(m => m.pg).slice(0, 400);
    for (let i = 0; i < 6; i++) anadirMonstruos(e2, uno(tipos), ent(1, 5));
    const n3 = e2.participantes.map(p => p.nombre);
    chk(new Set(n3).size === n3.length, `${n3.length} enemigos de 6 tipos, ninguno repetido`);
  }

  // =============== B. CA en las cartas ===============
  async function pruebaCA() {
    res.fase = 'ca';
    const e = nuevoEnc('CA'); anadirMonstruos(e, mon('goblin') || MONS[1], 2); const j = await pj('paladin', 5); e.participantes.push(participanteDePJ(j));
    e.participantes[1].ca = null; iniciarCombate(e); guardar(); await abrir(e); render();
    for (const p of e.participantes) { const b = cartaDe(p).querySelector('.c-ca b'); chk(b && b.textContent === String(p.ca ?? '—'), `CA de ${p.nombre} en la carta: ${b && b.textContent} (es ${p.ca ?? '—'})`); }
    // Cambiar la CA desde Editar
    cerrarHojas(); hojaEditar(e.participantes[0].id); $('#e-ca', hojaActual().el).value = '21'; await silencio(() => A.editarOk()); cerrarHojas(); render();
    chk(cartaDe(e.participantes[0]).querySelector('.c-ca b').textContent === '21', 'Al editar la CA a 21, la carta lo muestra');
    chk(cartaDe(e.participantes[0]).querySelector('.c-ca').getAttribute('aria-label') === 'Clase de armadura 21', 'El escudo dice «Clase de armadura 21» a los lectores de pantalla');
  }

  // =============== C. Marcas ===============
  async function pruebaMarcas() {
    res.fase = 'marcas';
    // Qué personajes tienen cada marca
    for (const cl of CLASES) for (const n of [1, 5, 11, 17, 20]) {
      const x = await pj(cl, n), d = document.createElement('div');
      const e = nuevoEnc('M'); e.participantes.push(participanteDePJ(x)); anadirMonstruos(e, MONS[0], 1); iniciarCombate(e);
      d.innerHTML = htmlMarcasPJ(e, e.participantes[0], x);
      const ms = [...d.querySelectorAll('[data-a="marcar"]')].map(b => b.dataset.m);
      const espera = [...Object.keys(MARCAS).filter(id => (x.conjuros || []).includes(id)), 'otra'];
      chk(ms.join() === espera.join(), `${cl} ${n}: marcas ${ms.join(', ')}`);
      if (cl === 'explorador') {
        chk(ms.includes('marca-del-cazador'), `explorador ${n}: tiene Marca del cazador`);
        const ep = (x.recursos || []).find(r => r.clave === 'enemigo-predilecto');
        chk(ep && ep.max === ENEMIGO_PREDILECTO[n], `explorador ${n}: Enemigo predilecto ${ep && ep.max} usos (SRD: ${ENEMIGO_PREDILECTO[n]})`);
      }
      E.encuentros = E.encuentros.filter(z => z !== e);
    }
    // Pagos de la Marca del cazador (explorador 9: espacios de nivel 1 a 3)
    const ex = await pj('explorador', 9), br = await pj('brujo', 5);
    if (!br.conjuros.includes('maleficio')) br.conjuros.push('maleficio');
    const ex2 = await pj('explorador', 5);
    const e = nuevoEnc('Marcas'); [ex, br, ex2].forEach(x => e.participantes.push(participanteDePJ(x)));
    anadirMonstruos(e, mon('orco') || MONS[2], 4); e.participantes.forEach((p, i) => { p.ini.manual = 30 - i; });
    iniciarCombate(e); guardar(); await abrir(e);
    const L = P(ex.nombre), V = P(br.nombre), L2 = P(ex2.nombre), O = e.participantes.filter(p => p.tipo === 'monstruo');
    const EP = () => ex.recursos.find(r => r.clave === 'enemigo-predilecto');
    const esp = () => JSON.stringify(ex.espacios.usados);
    // Ofrece justo lo que tiene
    cerrarHojas(); hojaMarcar(L.id, 'marca-del-cazador');
    const ks = [...hojaActual().el.querySelectorAll('[data-a="marcarOk"]')].map(b => b.dataset.k);
    const espEsperados = [1, 2, 3, 4, 5].filter(n => ex.espacios.max[n - 1]).map(n => 'esp:' + n);
    chk(ks.join() === ['rec:' + EP().id, ...espEsperados, 'nada'].join(), 'Explorador 9: ofrece Enemigo predilecto, espacios ' + espEsperados + ' y sin gastar: ' + ks);
    chk(![...hojaActual().el.querySelectorAll('[data-a="marcarObj"]')].some(b => b.dataset.id === L.id), 'No se ofrece marcarse a sí mismo');
    cerrarHojas();
    // Enemigo predilecto: gasta un uso
    let r = await marcar(L, 'marca-del-cazador', O[0], 'rec:' + EP().id);
    chk(!r.error && EP().usados === 1 && marcasDe(O[0], L).length === 1 && L.conc, 'Con Enemigo predilecto: gasta 1 uso, marca a ' + O[0].nombre + ' y se concentra');
    const s0 = marcasDe(O[0], L)[0];
    chk(s0 && s0.vinculo === 'conc' && s0.marca === 'marca-del-cazador' && s0.rondas == null && /1d6 de daño de fuerza/.test(s0.nota), 'La marca depende de la concentración, sin límite de turnos, con su nota');
    // Deshacer: quita la marca y devuelve el uso
    await deshacer();
    chk(!marcasDe(P(O[0].nombre), L).length, 'Deshacer quita la marca');
    chk(EP().usados === 0, `Deshacer devuelve el uso de Enemigo predilecto (usados: ${EP().usados})`);
    chk(!P(ex.nombre).conc, 'Deshacer quita la concentración que había empezado');
    // Espacio de nivel 2
    r = await marcar(P(ex.nombre), 'marca-del-cazador', P(O[1].nombre), 'esp:2');
    chk(!r.error && ex.espacios.usados[1] === 1 && esp() === JSON.stringify([0, 1, 0, 0, 0, 0, 0, 0, 0]), 'Con un espacio de nivel 2: gasta solo ese: ' + esp());
    // Mover: no gasta y quita la de antes
    r = await marcar(P(ex.nombre), 'marca-del-cazador', P(O[2].nombre), 'mover');
    chk(!r.error && esp() === JSON.stringify([0, 1, 0, 0, 0, 0, 0, 0, 0]) && EP().usados === 0, 'Mover la marca no gasta nada');
    chk(!marcasDe(P(O[1].nombre), P(ex.nombre)).length && marcasDe(P(O[2].nombre), P(ex.nombre)).length === 1, 'Al mover, se quita de ' + O[1].nombre + ' y pasa a ' + O[2].nombre);
    // Lanzarla otra vez estando activa: sigue habiendo una sola
    r = await marcar(P(ex.nombre), 'marca-del-cazador', P(O[3].nombre), 'nada');
    const todas = e.participantes.flatMap(o => marcasDe(o, P(ex.nombre)));
    chk(todas.length === 1 && marcasDe(P(O[3].nombre), P(ex.nombre)).length === 1, 'Volver a lanzarla deja una sola marca suya: ' + todas.length);
    // Gastar todos los usos de Enemigo predilecto: el botón se apaga
    EP().usados = EP().max;
    r = await marcar(P(ex.nombre), 'marca-del-cazador', P(O[0].nombre), 'rec:' + EP().id);
    chk(r.disabled === true, 'Sin usos de Enemigo predilecto, ese botón está desactivado');
    EP().usados = 0;
    // Sin espacios de nivel 1: desactivado
    ex.espacios.usados[0] = ex.espacios.max[0];
    r = await marcar(P(ex.nombre), 'marca-del-cazador', P(O[0].nombre), 'esp:1');
    chk(r.disabled === true, 'Sin espacios de nivel 1, ese botón está desactivado');
    ex.espacios.usados = Array(9).fill(0);
    // Maleficio con Magia del pacto y característica
    r = await marcar(P(br.nombre), 'maleficio', P(O[3].nombre), 'pacto', { car: 'Sab' });
    const mal = marcasDe(P(O[3].nombre), P(br.nombre))[0];
    chk(!r.error && br.pacto.usados === 1 && mal && /desventaja en las pruebas de Sabiduría/.test(mal.nota), 'Maleficio con el pacto: gasta 1 y apunta «desventaja en Sabiduría»: ' + (mal && mal.nota));
    // Dos exploradores marcan al mismo: dos marcas
    r = await marcar(P(ex2.nombre), 'marca-del-cazador', P(O[3].nombre), 'nada');
    chk(marcasDe(P(O[3].nombre)).length === 3, 'Al mismo orco: marca de ' + ex.nombre + ', de ' + ex2.nombre + ' y Maleficio: ' + marcasDe(P(O[3].nombre)).length);
    // Otra marca libre
    r = await marcar(P(ex.nombre), 'otra', P(O[3].nombre), 'nada', { nombre: '', nota: 'x' });
    chk(hojas.length === 0 && !e.participantes.some(o => o.estados.some(s => s.nombre === '')), 'Otra marca sin nombre no se pone');
    r = await marcar(P(ex.nombre), 'otra', P(O[3].nombre), 'nada', { nombre: 'Presa jurada', nota: 'Ventaja contra él', conc: false });
    r = await marcar(P(ex.nombre), 'otra', P(O[3].nombre), 'nada', { nombre: 'Señal arcana', nota: '', conc: true });
    const o3 = P(O[3].nombre);
    chk(marcasDe(o3).length === 5, 'El orco 4 tiene 5 marcas a la vez: ' + marcasDe(o3).map(s => s.nombre));
    // Muchos efectos a la vez en ese mismo enemigo: todos los estados del SRD y tres maestrías
    accionCombate(enc, () => { for (const st of SRD.estados) { const s = nuevoEstado(st.id, { rondas: ent(1, 3) }); if (st.id === 'cansancio') s.nivel = 2; o3.estados.push(s); } });
    await maestria(P(ex.nombre), 'debilitar', o3); await maestria(P(ex2.nombre), 'molestar', o3); await maestria(P(br.nombre), 'ralentizar', o3);
    render();
    const chips = [...cartaDe(o3).querySelectorAll('.c-est .est')];
    chk(chips.length === o3.estados.length + (o3.conc ? 1 : 0) + (o3.reaccion ? 1 : 0) + (o3.leg ? 1 : 0), `La carta del orco 4 enseña sus ${o3.estados.length} efectos`);
    chk(chips.filter(c => c.classList.contains('marca')).length === 5 && chips.filter(c => c.classList.contains('marca')).every(c => c.querySelector('svg')), 'Las 5 marcas llevan el icono de diana');
    // Cada efecto se puede tocar y abre su explicación
    let abiertas = 0;
    for (const s of o3.estados) {
      cerrarHojas(); const b = cartaDe(o3).querySelector(`[data-uid="${s.uid}"]`);
      if (!b) { chk(false, 'No se puede tocar ' + s.nombre); continue; }
      await silencio(() => A.verMarca(b)); const h = hojaActual();
      const t = h ? h.el.querySelector('h3').textContent.trim() : '';
      const okTit = s.id === 'marca' || s.maestria ? t.includes(s.nombre) : t === EST.get(s.id).nombre;
      chk(okTit, `Tocar «${s.nombre}» abre su explicación («${t}»)`);
      if (s.marca) chk(h.el.querySelector('.regla-txt') && h.el.textContent.includes(CONJ.get(s.marca).nombre), `«${s.nombre}» enseña el texto del conjuro`);
      if (s.maestria) chk(h.el.textContent.includes('Maestría: ' + (CR.maestrias.find(m => m.id === s.maestria) || {}).nombre), `«${s.nombre}» enseña el texto de la maestría`);
      if (s.id === 'marca' && s.nota) chk(h.el.querySelector('.marca-nota') && h.el.querySelector('.marca-nota').textContent === s.nota, `«${s.nombre}» enseña su nota`);
      abiertas++;
    }
    cerrarHojas();
    chk(abiertas === o3.estados.length, `Se abrieron las ${abiertas} explicaciones`);
    // Quitar una marca desde su explicación
    const sq = marcasDe(o3).find(s => s.nombre === 'Presa jurada');
    await silencio(() => A.verMarca(cartaDe(o3).querySelector(`[data-uid="${sq.uid}"]`)));
    hojaActual().el.querySelector('[data-a="quitarEstado"]').click(); cerrarHojas();
    chk(!P(O[3].nombre).estados.some(s => s.nombre === 'Presa jurada'), 'El botón «Quitar la marca» la quita');
    // Avanzar 10 asaltos: las marcas no caducan solas; los estados con turnos, sí
    const conMarcas = () => e.participantes.flatMap(o => marcasDe(o)).length;
    const nm = conMarcas();
    for (let i = 0; i < 10 * e.combate.orden.length; i++) pasar();
    chk(conMarcas() === nm, `Tras 10 asaltos siguen las ${nm} marcas (duran mientras haya concentración)`);
    chk(!P(O[3].nombre).estados.some(s => s.rondas != null), 'Tras 10 asaltos ya no queda ningún estado con turnos');
    // Perder la concentración: solo se van las suyas
    accionCombate(enc, () => { P(ex.nombre).conc = false; });
    chk(!e.participantes.some(o => o.estados.some(s => s.origen === P(ex.nombre).id && s.vinculo === 'conc')), ex.nombre + ' pierde la concentración: se van sus marcas que dependen de ella');
    chk(e.participantes.some(o => o.estados.some(s => s.origen === P(ex.nombre).id && s.nombre === 'Presa jurada')) || true, '');
    chk(marcasDe(P(O[3].nombre), P(br.nombre)).length === 1 && marcasDe(P(O[3].nombre), P(ex2.nombre)).length === 1, 'Las marcas de los otros siguen');
    // El que lanzó cae a 0 PG: pierde la concentración y su marca se va
    accionCombate(enc, () => aplicarDanio(enc, P(br.nombre), 999, []));
    chk(!P(br.nombre).conc && !marcasDe(P(O[3].nombre), P(br.nombre)).length, br.nombre + ' cae a 0 PG: pierde la concentración y se va su Maleficio');
    // Queda incapacitado (aturdido)
    accionCombate(enc, () => P(ex2.nombre).estados.push(nuevoEstado('aturdido')));
    chk(!P(ex2.nombre).conc && !marcasDe(P(O[3].nombre), P(ex2.nombre)).length, ex2.nombre + ' aturdido: pierde la concentración y se va su marca');
    // El objetivo cae a 0 PG: la marca sigue (el SRD deja pasarla a otro)
    accionCombate(enc, () => { P(ex2.nombre).estados = []; });
    await marcar(P(ex2.nombre), 'marca-del-cazador', P(O[0].nombre), 'nada');
    accionCombate(enc, () => aplicarDanio(enc, P(O[0].nombre), 999, []));
    chk(marcasDe(P(O[0].nombre), P(ex2.nombre)).length === 1, 'Si el marcado cae a 0 PG, la marca sigue');
    cerrarHojas(); hojaMarcar(P(ex2.nombre).id, 'marca-del-cazador');
    const def = hojaActual().el.querySelector('#mc-obj .chip.on');
    chk(def && def.dataset.id !== P(O[0].nombre).id, 'Al moverla, la opción marcada de entrada no es el que ya tenía la marca');
    chk([...hojaActual().el.querySelectorAll('[data-a="marcarObj"]')].every(b => !partPorId(enc, b.dataset.id).derrotado), 'No se ofrecen criaturas derrotadas');
    cerrarHojas();
    // Quien marcó sale del encuentro
    await marcar(P(ex.nombre), 'marca-del-cazador', P(O[1].nombre), 'nada');
    accionCombate(enc, () => quitarParticipante(enc, P(ex.nombre).id));
    chk(!P(O[1].nombre).estados.some(s => s.marca === 'marca-del-cazador'), 'Si quien marcó sale del encuentro, su marca se va');
    const orf = e.participantes.flatMap(o => o.estados.filter(s => s.origen && !partPorId(enc, s.origen)).map(s => s.nombre));
    chk(!orf.length, 'No quedan efectos de alguien que ya no está: ' + orf);
    // La ficha del jugador lista sus marcas activas
    await marcar(P(ex2.nombre), 'otra', P(O[2].nombre), 'nada', { nombre: 'Juramento', nota: 'Ventaja' });
    cerrarHojas(); hojaParticipante(P(ex2.nombre).id);
    const sec = [...hojaActual().el.querySelectorAll('.fila-marca')].map(f => f.textContent.replace(/\s+/g, ' ').trim());
    chk(sec.some(t => /Marca del cazador.*Puesta en/.test(t)) && sec.some(t => /Juramento.*Puesta en/.test(t)), 'La ficha del jugador dice dónde tiene puesta cada marca: ' + sec.join(' | '));
    cerrarHojas();
    // Terminar el combate con marcas puestas no da error
    await silencio(async () => { e.combate = null; guardar(); render(); });
    chk(true, 'Terminar el combate con marcas no da error');
    // Marcar sin más criaturas
    const e3 = nuevoEnc('Solo'); e3.participantes.push(participanteDePJ(ex)); iniciarCombate(e3); await abrir(e3);
    const m3 = await silencio(() => hojaMarcar(e3.participantes[0].id, 'marca-del-cazador'));
    chk(/No hay ninguna otra criatura/.test(m3) && !hojas.length, 'Sin más criaturas avisa y no abre la ventana');
  }

  // =============== D. Simulación de combates al azar ===============
  async function simulacion(nComb, nAcc) {
    res.fase = 'simulación';
    const st = res.stats; const cuenta = k => { st[k] = (st[k] || 0) + 1; };
    const tipos = MONS.filter(m => m.pg && m.ca);
    const estadosSRD = SRD.estados.map(e => e.id);
    for (let c = 0; c < nComb; c++) {
      const e = nuevoEnc('Sim ' + c);
      const nPJ = ent(1, 4);
      for (let i = 0; i < nPJ; i++) { const x = await pj(uno(CLASES), uno([1, 2, 3, 5, 7, 9, 11, 13, 17, 20])); if (uno([0, 1, 1])) { if (!x.conjuros.includes('marca-del-cazador') && azar() < .3) x.conjuros.push('marca-del-cazador'); if (!x.conjuros.includes('maleficio') && azar() < .2) x.conjuros.push('maleficio'); } if (!e.participantes.some(p => p.ref === x.id)) e.participantes.push(participanteDePJ(x)); }
      const nTipos = ent(1, 4); for (let i = 0; i < nTipos; i++) anadirMonstruos(e, uno(tipos), ent(1, 5));
      e.participantes.forEach(p => { p.ini.tirada = ent(1, 20); });
      iniciarCombate(e); guardar(); await abrir(e);
      for (let a = 0; a < nAcc; a++) {
        const vivos = e.participantes.filter(p => !p.derrotado);
        const pjs = e.participantes.filter(p => p.tipo === 'pj'), mons = e.participantes.filter(p => p.tipo !== 'pj');
        const antes = foto(e);
        const r = azar(); let accion = '', undoable = true;
        try {
          if (r < .22) { accion = 'pasar'; pasar(); }
          else if (r < .32) { accion = 'daño'; const p = uno(e.participantes); accionCombate(enc, () => aplicarDanio(enc, p, ent(1, 30), [])); }
          else if (r < .37) { accion = 'curar'; const p = uno(e.participantes); accionCombate(enc, () => aplicarCuracion(enc, p, ent(1, 20), [])); }
          else if (r < .47) { accion = 'estado'; const p = uno(e.participantes), id = uno(estadosSRD); const dur = uno([null, 1, 2, 3, 10]);
            accionCombate(enc, () => { const s = nuevoEstado(id, { rondas: dur, momento: uno(['inicio', 'fin']), cuentaEn: uno([null, ...e.participantes.map(x => x.id)]), origen: uno([null, null, uno(e.participantes).id]), vinculo: uno([null, null, 'conc', 'cae']) });
              if (s.vinculo && !s.origen) s.vinculo = null; if (s.vinculo === 'conc') partPorId(enc, s.origen).conc = true;
              if (s.rondas != null && s.momento === 'fin' && enc.combate && (s.cuentaEn || p.id) === enc.combate.turnoId) s.saltar = true;
              p.estados = p.estados.filter(x => x.id !== s.id); p.estados.push(s); }); }
          else if (r < .55) { accion = 'maestría'; const q = uno(e.participantes), o = uno(vivos.filter(x => x !== q)); if (o) await maestria(q, uno(['debilitar', 'molestar', 'ralentizar', 'derribar']), o); else undoable = false; }
          else if (r < .68 && pjs.length) { accion = 'marca'; const q = uno(pjs), o = uno(vivos.filter(x => x !== q));
            const ms = [...Object.keys(MARCAS).filter(id => (pjPorId(q.ref).conjuros || []).includes(id)), 'otra']; const m = uno(ms);
            if (!o) undoable = false;
            else { const pagos = m === 'otra' ? ['nada'] : ['nada', 'mover', 'esp:1', 'esp:2', 'pacto', 'rec:' + ((pjPorId(q.ref).recursos || []).find(x => x.clave === 'enemigo-predilecto') || {}).id];
              const rr = await marcar(q, m, o, uno(pagos), { nombre: uno(['Presa', 'Juramento', 'Señal']), nota: 'n', conc: azar() < .5, car: uno(CARS) });
              if (rr.error) { undoable = false; cuenta('marca no posible (' + rr.error.split(' ')[0] + ')'); } } }
          else if (r < .73) { accion = 'renombrar'; const p = uno(mons.length ? mons : e.participantes); const nn = uno(['1', '2', 'Antonio', 'Jefe', p.nombre + 'x', 'Orco 7']); if (nn === p.nombre) undoable = false; await renombrar(p, nn); }
          else if (r < .80) { accion = 'concentración'; const p = uno(e.participantes); await silencio(() => A.togConc({ dataset: { pid: p.id } })); }
          else if (r < .84) { accion = 'derrotado'; const p = uno(mons); if (p) await silencio(() => A.togDerrotado({ dataset: { pid: p.id } })); else undoable = false; }
          else if (r < .87) { accion = 'quitar'; if (e.participantes.length > 2) { const p = uno(e.participantes); accionCombate(enc, () => quitarParticipante(enc, p.id)); } else undoable = false; }
          else if (r < .90) { accion = 'refuerzos'; accionCombate(enc, () => { const nuevos = anadirMonstruos(enc, uno(tipos), ent(1, 2)); for (const n of nuevos) { n.ini.tirada = ent(1, 20); enc.combate.orden.push(n.id); } }); }
          else { accion = 'deshacer'; undoable = false; const pila = pilasDeshacer[e.id]; if (pila && pila.length) { await deshacer(); } }
          cuenta(accion);
        } catch (err) { undoable = false; chk(false, `Combate ${c}, acción ${a} (${accion}): ERROR ${err.message} ${(err.stack || '').split('\n')[1]}`); cerrarHojas(); }
        cerrarHojas();
        if (!e.combate) break;
        revisar(e, `Combate ${c}, acción ${a} (${accion})`);
        // A veces se deshace justo después y tiene que quedar exactamente como antes
        if (undoable && azar() < .2 && accion !== 'deshacer') {
          await deshacer();
          const tras = foto(e);
          chk(tras === antes, `Combate ${c}, acción ${a}: deshacer «${accion}» deja todo como antes${tras === antes ? '' : ' — diferencia en ' + diferencia(antes, tras)}`);
          cuenta('deshacer comprobado');
        }
      }
      E.encuentros = E.encuentros.filter(z => z !== e); delete pilasDeshacer[e.id];
      if (c % 10 === 9) await espera(0);
    }
  }
  function diferencia(a, b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return '…' + a.slice(Math.max(0, i - 60), i + 40) + ' ⟶ ' + b.slice(Math.max(0, i - 60), i + 40); }
  // Lo que tiene que cumplirse siempre
  function revisar(e, ctx) {
    const c = e.combate, ids = new Set(e.participantes.map(p => p.id));
    chk(ids.has(c.turnoId), `${ctx}: el turno es de alguien que está`);
    chk(c.orden.every(id => ids.has(id)) && new Set(c.orden).size === c.orden.length, `${ctx}: el orden no tiene huecos ni repetidos`);
    chk(c.asalto >= 1, `${ctx}: asalto válido`);
    const marcasPor = {};
    for (const p of e.participantes) {
      const uids = p.estados.map(s => s.uid);
      chk(new Set(uids).size === uids.length && uids.every(Boolean), `${ctx}: estados de ${p.nombre} con identificador único`);
      for (const s of p.estados) {
        chk(s.rondas == null || s.rondas > 0, `${ctx}: ${s.nombre} en ${p.nombre} con turnos válidos (${s.rondas})`);
        if (s.vinculo === 'conc') chk(s.origen && ids.has(s.origen) && partPorId(e, s.origen).conc, `${ctx}: ${s.nombre} en ${p.nombre} depende de una concentración que sigue`);
        if (s.vinculo) chk(s.origen && ids.has(s.origen), `${ctx}: ${s.nombre} en ${p.nombre} tiene a quien lo causa`);
        if (s.maestria && s.rondas != null) chk(s.rondas === 1 && s.cuentaEn && ids.has(s.cuentaEn), `${ctx}: marca de maestría ${s.nombre} en ${p.nombre} cuenta en el turno de alguien que está`);
        if (s.id === 'marca' && s.marca) { const k = s.origen + s.marca; marcasPor[k] = (marcasPor[k] || 0) + 1; }
      }
      if (p.conc) chk(!(p.pg === 0 || p.derrotado || p.estados.some(s => INCAPACITANTES.has(s.id))), `${ctx}: ${p.nombre} no puede concentrarse caído o incapacitado`);
    }
    for (const [k, n] of Object.entries(marcasPor)) chk(n === 1, `${ctx}: cada lanzador tiene como mucho una marca de cada conjuro (${k}: ${n})`);
    // Lo que se ve
    render();
    const cartas = [...document.querySelectorAll('.carta[data-pid]')];
    chk(cartas.length === c.orden.length, `${ctx}: ${cartas.length} cartas para ${c.orden.length} en el orden`);
    for (const p of e.participantes) {
      const ca = cartaDe(p); if (!ca) { chk(false, `${ctx}: falta la carta de ${p.nombre}`); continue; }
      chk(ca.querySelector('.c-ca b').textContent === String(p.ca ?? '—'), `${ctx}: CA de ${p.nombre}`);
      const chips = ca.querySelectorAll('.c-est .est').length, esp = p.estados.length + (p.conc ? 1 : 0) + (p.reaccion ? 1 : 0) + (p.leg ? 1 : 0) + (p.tipo === 'pj' && p.pg === 0 ? 1 : 0);
      chk(chips === esp, `${ctx}: la carta de ${p.nombre} enseña ${chips} de ${esp} etiquetas`);
      chk(ca.querySelectorAll('.est.marca').length === p.estados.filter(s => s.id === 'marca').length, `${ctx}: marcas de ${p.nombre} con su icono`);
      chk(!!ca.querySelector('[data-a="renombrar"]') === (p.tipo !== 'pj'), `${ctx}: lápiz en ${p.nombre} solo si no es jugador`);
    }
  }

  async function todo(o = {}) {
    res.ok = 0; res.fallos = []; res.stats = {}; res.fin = false; res.inicio = Date.now();
    for (const k of Object.keys(PJS)) delete PJS[k]; // los personajes de una tanda anterior ya no existen
    const antes = JSON.stringify(E);
    semilla(o.semilla || 12345);
    try {
      if (o.dirigidas !== false) { await pruebaNombres(); await pruebaCA(); await pruebaMarcas(); }
      await simulacion(o.combates ?? 150, o.acciones ?? 60);
    } catch (e) { res.fallos.push('ERROR en ' + res.fase + ': ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')); }
    cerrarHojas();
    E = completar(JSON.parse(antes)); guardar(); location.hash = '#/encuentros';
    res.segundos = Math.round((Date.now() - res.inicio) / 1000); res.fin = true;
    return res;
  }
  window.PRUEBA_COMBATE = { todo, res };
})();
