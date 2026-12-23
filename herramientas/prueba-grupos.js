// Pruebas de los jugadores compartidos dentro de un grupo de encuentros: PG, estados, concentración,
// deshacer, añadir y sacar encuentros, restablecer, duplicar y descansos, más una simulación al azar.
// Se carga en la app de pruebas (localhost) y se lanza con PRUEBA_GRUPOS.todo({ pasos: 3000, semilla: 1 }).
(() => {
  const res = { ok: 0, fallos: [] };
  const chk = (c, t) => { if (c) res.ok++; else if (res.fallos.length < 100) res.fallos.push(t); };
  const espera = t => new Promise(r => setTimeout(r, t));
  let azar = Math.random;
  const semilla = s => { azar = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const ent = (a, b) => a + Math.floor(azar() * (b - a + 1)), uno = l => l[Math.floor(azar() * l.length)];
  const nuevoPJ = (nombre, pgMax) => { const pj = { id: uid(), nombre, jugador: '', clase: 'Clérigo', nivel: 5, ca: 15, pgMax, des: 12, iniDes: true, iniBC: false, iniExtra: 0, notas: '' }; E.personajes.push(pj); return pj; };
  const nuevoEnc = (nombre, pjs, g) => { const e = { id: uid(), nombre, participantes: pjs.map(participanteDePJ), combate: null, notas: '', mod: Date.now() }; anadirMonstruos(e, MONS.find(m => m.pg > 5 && m.pg < 40), 2); if (g) e.grupo = g.id; E.encuentros.push(e); guardar(); return e; };
  const nuevoGrupo = nombre => { const g = { id: uid(), nombre }; E.gruposEnc.push(g); guardar(); return g; };
  const en = (e, pj) => e.participantes.find(p => p.ref === pj.id && p.tipo === 'pj');
  const empezar = e => { e.participantes.forEach(p => { if (p.ini.tirada == null) p.ini.tirada = 10; }); iniciarCombate(e); guardar(); };
  const vista = (e, p) => { const s = estadoPJ(e, p); s.estados.forEach(x => { delete x.origen; delete x.cuentaEn; }); return JSON.stringify(s); };
  const cerrar = () => { for (const h of [...hojas]) { if (h.el.open) h.el.close(); h.el.dispatchEvent(new Event('close')); } };
  const ir = async h => { // insistir hasta estar en esa pantalla sin cambios pendientes
    cerrar(); for (let i = 0; i < 40; i++) { if (location.hash !== h) location.hash = h; await espera(20); if (location.hash === h && !navPendiente && !sincProgramada && !hojas.length) break; }
    if (location.hash !== h) chk(false, `PRUEBA: no se ha podido abrir ${h}`); render();
  };
  const responder = async (fn, v) => { const p0 = window.preguntar; const ant = preguntar; preguntar = async () => v; try { await fn(); } finally { preguntar = ant; } };

  async function dirigidas() {
    E = completar({});
    const a = nuevoPJ('Ana', 30), b = nuevoPJ('Berto', 40), c = nuevoPJ('Ciro', 20);
    const g = nuevoGrupo('Sesión'), e1 = nuevoEnc('E1', [a, b], g), e2 = nuevoEnc('E2', [a, b, c], g), fuera = nuevoEnc('Fuera', [a, b]);
    empezar(e1);
    accionCombate(e1, () => aplicarDanio(e1, en(e1, a), 12, []));
    chk(en(e2, a).pg === 18, 'el daño pasa al otro encuentro del grupo');
    chk(en(fuera, a).pg === 30, 'un encuentro fuera del grupo no cambia');
    accionCombate(e1, () => { aplicarTemp(e1, en(e1, b), 7); en(e1, a).conc = true; en(e1, b).estados.push(nuevoEstado('otro', { nombre: 'Bendecido', origen: en(e1, a).id, vinculo: 'conc' })); });
    chk(en(e2, b).pgTemp === 7 && en(e2, a).conc, 'pasan los PG temporales y la concentración');
    chk(en(e2, b).estados[0] && en(e2, b).estados[0].origen === en(e2, a).id, 'el estado apunta a la misma jugadora en el otro encuentro');
    const mon = e1.participantes.find(p => p.tipo === 'monstruo');
    accionCombate(e1, () => en(e1, a).estados.push(nuevoEstado('agarrado', { origen: mon.id, vinculo: 'cae' })));
    const ag = en(e2, a).estados.find(s => s.id === 'agarrado');
    chk(ag && ag.origen === null && en(e1, a).estados.find(s => s.id === 'agarrado').origen === mon.id, 'un estado de un monstruo pasa sin origen y en su encuentro lo conserva');
    accionCombate(e2, () => aplicarCuracion(e2, en(e2, a), 2, []));
    chk(en(e1, a).pg === 20 && en(e1, a).estados.find(s => s.id === 'agarrado').origen === mon.id, 'curar en el otro encuentro no pierde quién causaba el estado');
    accionCombate(e1, () => aplicarDanio(e1, mon, 999, []));
    chk(!en(e1, a).estados.some(s => s.id === 'agarrado') && !en(e2, a).estados.some(s => s.id === 'agarrado'), 'al caer el monstruo termina el agarre en todo el grupo');
    // Perder la concentración en otro encuentro
    accionCombate(e2, () => { en(e2, a).conc = false; });
    chk(!en(e1, b).estados.length && !en(e1, a).conc, 'perder la concentración quita lo que dependía de ella en todo el grupo');
    // Deshacer
    const antes = en(e1, b).pg; await ir('#/combate/' + e1.id);
    accionCombate(e1, () => aplicarDanio(e1, en(e1, b), 15, []));
    A.deshacer();
    chk(en(e1, b).pg === antes && en(e2, b).pg === antes, 'deshacer también vuelve atrás en el grupo');
    // Terminar el combate y curar fuera, desde el grupo
    await responder(A.terminarCombate, true); await espera(60);
    chk(!e1.combate && en(e2, a).pg === 20, 'al terminar el combate se conserva la vida');
    await ir('#/encuentros');
    const boton = [...document.querySelectorAll('.g-pj')].find(x => /Ana/.test(x.textContent));
    chk(!!boton && document.querySelectorAll('.g-pj').length === 3, 'en el grupo salen los tres jugadores');
    if (boton) { A.vidaGrupo(boton); $('#cant').value = 5; A.pgAccion({ dataset: { q: 'curar', pid: boton.dataset.pid } }); }
    chk(en(e1, a).pg === 25 && en(e2, a).pg === 25, 'se cura desde el grupo sin combate');
    A.pgAccion({ dataset: { q: 'curar', pid: boton.dataset.pid } }); $('#cant') && ($('#cant').value = 100); A.pgAccion({ dataset: { q: 'danio', pid: boton.dataset.pid } });
    chk(en(e2, a).pg === 0 && en(e2, a).muerte.ko === 3 && en(e1, a).muerte.ko === 3, 'daño fuera del combate: muerte compartida');
    A.pgAccion({ dataset: { q: 'curar', pid: boton.dataset.pid } }); cerrar();
    // Llegan encuentros y jugadores nuevos
    accionCombate(e1, () => aplicarDanio(e1, en(e1, b), 11, []));
    const e3 = nuevoEnc('E3', [a, b], g);
    chk(en(e3, b).pg === en(e1, b).pg, 'un encuentro nuevo del grupo recibe a los jugadores como están');
    const e4 = nuevoEnc('E4', [], g); e4.participantes.push(participanteDePJ(b)); guardar();
    chk(en(e4, b).pg === en(e1, b).pg, 'añadir un jugador a un encuentro del grupo lo trae como está');
    empezar(e4); e4.participantes.push(participanteDePJ(a)); accionCombate(e4, () => aplicarDanio(e4, en(e4, a), 3, []));
    chk(en(e1, a).pg === en(e4, a).pg, 'jugador nuevo en un combate en curso queda igual que en el grupo');
    e4.combate = null; guardar();
    // Encuentro ya jugado sin grupo que se mete en uno donde están intactos
    accionCombate(fuera, () => aplicarDanio(fuera, en(fuera, b), 21, []));
    const g2 = nuevoGrupo('Otra'), n1 = nuevoEnc('N1', [a, b], g2); fuera.grupo = g2.id; guardar();
    chk(en(n1, b).pg === 19, 'al meter en el grupo un encuentro ya jugado, vale su vida');
    chk(en(e1, b).pg !== 19, 'cada grupo lleva su cuenta');
    delete fuera.grupo; guardar(); accionCombate(fuera, () => aplicarCuracion(fuera, en(fuera, b), 5, []));
    chk(en(n1, b).pg === 19 && en(fuera, b).pg === 24, 'al sacarlo del grupo va por libre');
    // Duplicar y restablecer
    await ir('#/encuentro/' + e1.id); const pgB = en(e1, b).pg; A.duplicarEnc(); await espera(40);
    const dup = E.encuentros[E.encuentros.length - 1];
    chk(dup.nombre === 'E1 (copia)' && en(dup, b).pg === pgB && en(e1, b).pg === pgB, 'duplicar no cura al grupo');
    await ir('#/encuentro/' + e1.id); await responder(A.restablecer, 'enemigos');
    chk(en(e1, b).pg === pgB && e1.participantes.filter(p => p.tipo !== 'pj').every(p => p.pg === p.pgMax && !p.derrotado), 'restablecer solo a los enemigos');
    await responder(A.restablecer, 'todos');
    chk(en(e2, b).pg === 40, 'restablecer también a los jugadores cura a todo el grupo');
    // Descansos
    b.recursos = [{ id: 'r', nombre: 'Cosa', max: 2, usados: 2, descanso: 'largo' }];
    accionCombate(e1, () => { aplicarDanio(e1, en(e1, b), 10, []); aplicarTemp(e1, en(e1, b), 4); en(e1, b).estados.push(nuevoEstado('cansancio', { nivel: 2 }), nuevoEstado('cegado', { rondas: 3 }), nuevoEstado('envenenado')); });
    accionCombate(e2, () => aplicarDanio(e2, en(e2, c), 20, []));
    await responder(() => A.descansoGrupo({ dataset: { g: g.id, tipo: 'corto' } }), true);
    let x = en(e2, b);
    chk(x.pg === 30 && x.pgTemp === 4 && b.recursos[0].usados === 2 && !x.estados.some(s => s.id === 'cegado') && x.estados.some(s => s.id === 'envenenado'), 'descanso corto');
    await responder(() => A.descansoGrupo({ dataset: { g: g.id, tipo: 'largo' } }), true);
    x = en(e2, b);
    chk(x.pg === 40 && !x.pgTemp && b.recursos[0].usados === 0 && x.estados.find(s => s.id === 'cansancio').nivel === 1, 'descanso largo');
    chk(en(e2, c).pg === 0, 'quien está a 0 PG no descansa');
    empezar(e1); accionCombate(e1, () => aplicarDanio(e1, en(e1, b), 5, []));
    await responder(() => A.descansoGrupo({ dataset: { g: g.id, tipo: 'largo' } }), true);
    chk(en(e1, b).pg === 35, 'no se descansa con un combate en curso');
    // Subida de PG máximos desde el perfil y guardado/recarga
    b.pgMax = 50; sincronizarPJ(b, 'pgMax');
    chk(en(e1, b).pgMax === 50 && en(e2, b).pgMax === 50 && g.pjs[b.id].pgMax === 50 && en(e2, b).pg === 35, 'los PG máximos nuevos llegan a todos');
    const foto = JSON.stringify(E.encuentros); E = completar(JSON.parse(JSON.stringify(E))); guardar();
    chk(JSON.stringify(E.encuentros) === foto, 'guardar y volver a abrir no cambia nada');
    // Grupos de antes de esta versión: manda el que está tocado, no el que está intacto
    const v = clonar(E); v.gruposEnc.forEach(y => delete y.pjs); v.encuentros.forEach(y => { delete y.sg; y.combate = null; y.participantes.forEach(p => delete p.sg); });
    const [v1, v2] = v.encuentros.filter(y => y.grupo === g.id); en(v2, b).pg = 50; en(v2, b).estados = []; en(v2, b).conc = false; v2.mod = Date.now() + 1e6; v.encuentros = [v1, v2];
    E = completar(v); guardar(); chk(en(E.encuentros[1], b).pg === 35, 'grupo antiguo: vale el encuentro jugado');
    cerrar();
  }

  async function alAzar(pasos) {
    E = completar({});
    const pjs = [1, 2, 3, 4].map(i => nuevoPJ('J' + i, 10 * i + 10)), gs = [nuevoGrupo('A'), nuevoGrupo('B')];
    for (let i = 0; i < 6; i++) nuevoEnc('X' + i, pjs.filter(() => azar() < .8), uno([gs[0], gs[1], null]));
    for (let i = 0; i < pasos; i++) {
      const e = uno(E.encuentros), p = uno(e.participantes); if (!p) continue;
      const q = ent(1, 12), libre = {}; let nom = q;
      for (const o of E.encuentros) if (!o.grupo && o !== e) libre[o.id] = JSON.stringify(o);
      if (q <= 3) accionCombate(e, () => aplicarDanio(e, p, ent(1, 15), []));
      else if (q === 4) accionCombate(e, () => aplicarCuracion(e, p, ent(1, 20), []));
      else if (q === 5) accionCombate(e, () => { const o = uno(e.participantes); if (azar() < .5) o.conc = true; p.estados.push(nuevoEstado(uno(['cegado', 'agarrado', 'envenenado']), { rondas: uno([null, 1, 3]), momento: uno(['inicio', 'fin']), origen: uno([null, o.id]), cuentaEn: uno([null, o.id]), vinculo: uno([null, 'conc', 'cae']) })); });
      else if (q === 6) { if (e.combate) accionCombate(e, () => pasarTurno(e)); else empezar(e); }
      else if (q === 7) { if (e.combate && azar() < .4) { e.combate = null; delete pilasDeshacer[e.id]; guardar(); } }
      else if (q === 8) { const g = uno([gs[0], gs[1], null]); if (azar() < .3) { if (g) e.grupo = g.id; else delete e.grupo; guardar(); } }
      else if (q === 9) { const pl = pilasDeshacer[e.id]; if (pl && pl.length) { const f = { encVida: e.id, el: document.body, opts: { fija: true } }; hojas.push(f); A.deshacer(); hojas.splice(hojas.indexOf(f), 1); /* sin cambiar de pantalla: el navegador limita los cambios seguidos */ } }
      else if (q === 10) { const f = pjs.find(x => !en(e, x)); if (f) { e.participantes.push(participanteDePJ(f)); if (e.combate) limpiarOrden(e); guardar(); } else if (e.participantes.length > 3) accionCombate(e, () => quitarParticipante(e, p.id)); }
      else if (q === 11) { const pj = uno(pjs); pj.pgMax = ent(10, 60); sincronizarPJ(pj, 'pgMax'); }
      else await responder(() => A.descansoGrupo({ dataset: { g: uno(gs).id, tipo: uno(['corto', 'largo']) } }), true);
      for (const g of gs) for (const pj of pjs) {
        const l = miembrosGrupo('enc', g).filter(o => en(o, pj)).map(o => vista(o, en(o, pj)));
        chk(l.every(t => t === l[0]), `paso ${i} (${nom}): ${pj.nombre} no está igual en todo el grupo ${g.nombre}`);
      }
      for (const [id, t] of Object.entries(libre)) if (q !== 11) chk(JSON.stringify(encPorId(id)) === t, `paso ${i} (${nom}): ha cambiado un encuentro sin grupo`);
      for (const o of E.encuentros) for (const p2 of o.participantes) for (const s of p2.estados) chk(!s.origen || !!partPorId(o, s.origen) || !s.vinculo, `paso ${i} (${nom}): estado con un origen que no está`);
      const f2 = JSON.stringify(E); guardar(); chk(JSON.stringify(E) === f2, `paso ${i} (${nom}): guardar dos veces cambia algo`);
      if (i % 200 === 0) await espera(0);
    }
  }
  window.PRUEBA_GRUPOS = { res, async todo({ pasos = 3000, semilla: s = 1 } = {}) {
    res.ok = 0; res.fallos = []; semilla(s); ignorarPop = 0; entradasHoja = 0; navPendiente = null;
    const antes = JSON.stringify(E), ps = history.pushState, go = history.go; history.pushState = () => {}; history.go = () => {};
    try { await dirigidas(); await alAzar(pasos); } catch (e) { res.fallos.push('ERROR ' + e.stack); }
    finally { cerrar(); E = completar(JSON.parse(antes)); guardar(); location.hash = '#/encuentros'; render(); history.pushState = ps; history.go = go; }
    return res;
  } };
})();
