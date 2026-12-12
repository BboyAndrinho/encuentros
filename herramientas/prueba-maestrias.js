// Pruebas de las propiedades de maestría de las armas (SRD 5.2.1) en los encuentros.
// Se carga en la app de pruebas (localhost) junto a pruebas-creador.js y prueba-hoja.js, y se lanza con
// PRUEBA_MAESTRIAS.todo(). Deja el resultado en PRUEBA_MAESTRIAS.res = { ok: [...], fallos: [...] }.
(() => {
  const res = { ok: [], fallos: [], fase: '' };
  const chk = (cond, txt) => (cond ? res.ok : res.fallos).push(txt);
  const espera = t => new Promise(r => setTimeout(r, t));
  history.pushState = () => {}; history.go = () => {};

  // ---------- 1. Tabla de armas del SRD 5.2.1 (propiedad de maestría de cada arma) ----------
  const TABLA = {
    baston: 'Derribar', daga: 'Mellar', garrote: 'Ralentizar', 'garrote-grande': 'Empujar', 'hacha-de-mano': 'Molestar',
    hoz: 'Mellar', jabalina: 'Ralentizar', lanza: 'Debilitar', 'martillo-ligero': 'Mellar', maza: 'Debilitar',
    'arco-corto': 'Molestar', 'ballesta-ligera': 'Ralentizar', dardo: 'Molestar', honda: 'Ralentizar',
    alabarda: 'Hender', cimitarra: 'Mellar', 'espada-corta': 'Molestar', 'espada-larga': 'Debilitar', espadon: 'Rozar',
    estoque: 'Molestar', guja: 'Rozar', 'hacha-a-dos-manos': 'Hender', 'hacha-de-guerra': 'Derribar', 'lanza-de-caballeria': 'Derribar',
    'lucero-del-alba': 'Debilitar', mangual: 'Debilitar', 'maza-a-dos-manos': 'Derribar', 'martillo-de-guerra': 'Empujar', pica: 'Empujar',
    'pico-de-guerra': 'Debilitar', latigo: 'Ralentizar', tridente: 'Derribar',
    'arco-largo': 'Ralentizar', 'ballesta-de-mano': 'Molestar', 'ballesta-pesada': 'Empujar', cerbatana: 'Molestar',
    mosquete: 'Ralentizar', pistola: 'Molestar'
  };
  function tablaArmas() {
    res.fase = 'tabla';
    const armas = CR.armas || [];
    chk(armas.length === 38, `Hay 38 armas en los datos (hay ${armas.length})`);
    for (const a of armas) chk(TABLA[a.id] === a.maestria, `${a.nombre}: maestría ${a.maestria} (SRD: ${TABLA[a.id] || '¿no está en la tabla?'})`);
    for (const id of Object.keys(TABLA)) chk(armas.some(a => a.id === id), `El arma ${id} existe en los datos`);
    const ms = (CR.maestrias || []).map(m => m.id).sort().join(',');
    chk(ms === 'debilitar,derribar,empujar,hender,mellar,molestar,ralentizar,rozar', 'Las 8 maestrías del SRD tienen texto: ' + ms);
    // El texto de cada una dice lo que el SRD (comprobación de las frases clave)
    const T = id => ((CR.maestrias || []).find(m => m.id === id) || {}).texto || '';
    chk(/desventaja en su próxima tirada de ataque antes del principio de tu siguiente turno/.test(T('debilitar')), 'Debilitar: «desventaja… antes del principio de tu siguiente turno»');
    chk(/ventaja en tu siguiente tirada de ataque contra esa criatura antes del final de tu siguiente turno/.test(T('molestar')), 'Molestar: «ventaja… antes del final de tu siguiente turno»');
    chk(/reducir su velocidad en 3 m hasta el principio de tu siguiente turno/.test(T('ralentizar')) && /no superará los 3 m/.test(T('ralentizar')), 'Ralentizar: «3 m hasta el principio de tu siguiente turno» y no se acumula');
    chk(/Constitución \(CD 8 más el modificador por característica usado en la tirada de ataque y tu bonificador por competencia\)/.test(T('derribar')) && /derribada/.test(T('derribar')), 'Derribar: TS de Constitución CD 8 + mod + BC, si falla queda derribada');
    chk(/igual al modificador por característica/.test(T('rozar')), 'Rozar: daño igual al modificador');
  }

  // ---------- 2. Las armas de cada personaje: maestría, CD de Derribar y daño de Rozar ----------
  const modDeArma = (pj, a) => {
    const md = k => modDe(pj[k] ?? 10), pr = norm(a.propiedades);
    return /sutil/.test(pr) ? Math.max(md('fue'), md('des')) : a.tipo === 'distancia' ? md('des') : md('fue');
  };
  function revisarArmas(pj, ctx) {
    const c = clasePJ(pj), h = pj.hoja, bc = bcDeNivel(pj.nivel);
    const ats = ataquesPJ(pj).filter(a => a.arma);
    for (const a of ats) {
      chk(a.maestria === (h.maestria || []).includes(a.arma.nombre), `${ctx}: ${a.nombre} marca la maestría ${a.maestria ? 'como dominada' : 'como no dominada'} igual que su perfil`);
      if (c.id !== 'monje') {
        const m = modDeArma(pj, a.arma);
        chk(a.modCar === m, `${ctx}: ${a.nombre} usa el modificador ${a.modCar} (esperado ${m})`);
        chk(a.cdMaestria === 8 + m + bc, `${ctx}: ${a.nombre} CD de Derribar ${a.cdMaestria} (8 + ${m} + ${bc})`);
      }
    }
    // Lo que se ve en la ventana del combate
    const div = document.createElement('div'); div.innerHTML = htmlArmasPJ(pj, 'x');
    const filas = [...div.querySelectorAll('details.arma')];
    chk(filas.length === ats.length, `${ctx}: salen ${filas.length} armas en el combate (tiene ${ats.length})`);
    filas.forEach((d, i) => {
      const a = ats[i], mid = norm(a.arma.maestria || ''), et = d.querySelector('.maestria');
      chk(!!et && et.textContent.includes(a.arma.maestria) && et.classList.contains('no') === !a.maestria, `${ctx}: etiqueta de ${a.nombre} (${et ? et.textContent : 'sin etiqueta'})`);
      const btn = d.querySelector('[data-a="maestriaMarcar"]');
      if (!a.maestria) chk(!btn && /No tiene esta arma elegida/.test(d.textContent), `${ctx}: ${a.nombre} sin maestría no deja aplicarla`);
      else if (['debilitar', 'molestar', 'ralentizar', 'derribar'].includes(mid)) chk(btn && btn.dataset.m === mid, `${ctx}: ${a.nombre} tiene el botón de ${mid}`);
      else chk(!btn, `${ctx}: ${a.nombre} (${mid}) no tiene botón de marcar`);
      if (a.maestria && mid === 'derribar') chk(d.textContent.includes('CD ' + a.cdMaestria), `${ctx}: ${a.nombre} muestra la CD ${a.cdMaestria}`);
      if (a.maestria && mid === 'rozar') chk(d.textContent.includes(`causa ${Math.max(0, a.modCar)} de daño`), `${ctx}: ${a.nombre} muestra el daño de Rozar`);
    });
    return ats.length;
  }
  async function armasDeClases() {
    res.fase = 'clases';
    const MAES = { barbaro: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4], guerrero: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6], paladin: [2], explorador: [2], picaro: [2] };
    for (const [clase, lvls] of [['barbaro', [1, 4, 10]], ['guerrero', [1, 4, 10, 16]], ['paladin', [1, 8]], ['explorador', [1, 8]], ['picaro', [1, 8]], ['monje', [5]], ['mago', [3]], ['clerigo', [3]]]) {
      for (const n of lvls) {
        const pj = await HOJAS.subido(clase, 'humano', 'soldado', n, `M-${clase}-${n}`);
        const t = MAES[clase], esperado = t ? t[Math.min(n, t.length) - 1] : 0;
        chk((pj.hoja.maestria || []).length === esperado, `${clase} ${n}: elige ${esperado} armas de maestría (tiene ${(pj.hoja.maestria || []).length})`);
        revisarArmas(pj, `${clase} ${n}`);
      }
    }
    // Un guerrero con TODAS las armas en el inventario: cada una con su maestría
    const g = await HOJAS.subido('guerrero', 'humano', 'soldado', 5, 'M-todas');
    const inv = inventarioPJ(g); inv.inventario = CR.armas.map(a => ({ n: a.nombre, c: 1 }));
    g.hoja.maestria = CR.armas.filter((a, i) => i % 2 === 0).map(a => a.nombre);
    chk(revisarArmas(g, 'guerrero con todas las armas') === CR.armas.length, 'Salen las 38 armas');
    const todasMaes = new Set(ataquesPJ(g).filter(a => a.arma && a.maestria).map(a => norm(a.arma.maestria)));
    chk(todasMaes.size === 8, 'Las 8 maestrías aparecen como dominadas en alguna arma: ' + [...todasMaes].join(', '));
  }

  // ---------- 3. Las marcas en el combate: cuándo se ponen y cuándo se quitan ----------
  let enc;
  const P = n => enc.participantes.find(p => p.nombre === n);
  const turno = () => partPorId(enc, enc.combate.turnoId).nombre;
  const cerrarHojas = () => { for (const h of [...hojas]) { if (h.el.open) h.el.close(); h.el.dispatchEvent(new Event('close')); } };
  async function combate(defs) {
    cerrarHojas();
    const gob = MONS.find(m => /secuaz-goblin|goblin/.test(m.id)) || MONS[0];
    const ps = defs.map(([nombre, ini]) => {
      const p = /^[A-Z][a-z]+$/.test(nombre) && !/^G\d/.test(nombre)
        ? participanteDePJ({ id: uid(), nombre, nivel: 3, ca: 15, pgMax: 20, des: 12, iniDes: true })
        : participanteDeMon(gob, nombre);
      p.ini.manual = ini; return p;
    });
    enc = { id: uid(), nombre: 'Prueba maestrías', participantes: ps, combate: null, notas: '', mod: Date.now() };
    E.encuentros.push(enc); iniciarCombate(enc); guardar();
    location.hash = '#/combate/' + enc.id; await espera(60);
  }
  async function marcar(atacante, objetivo, m) {
    cerrarHojas();
    A.maestriaMarcar({ dataset: { pid: P(atacante).id, m } });
    const b = [...hojaActual().el.querySelectorAll('[data-a="maestriaOk"]')].find(x => x.dataset.obj === P(objetivo).id);
    if (!b) { chk(false, `No sale ${objetivo} para marcar`); return; }
    A.maestriaOk(b); cerrarHojas();
  }
  const pasar = () => accionCombate(enc, () => pasarTurno(enc));
  const irA = async (nombre, asalto) => { for (let i = 0; i < 40 && !(turno() === nombre && enc.combate.asalto === asalto); i++) pasar(); };
  const marcas = (obj, nombre) => P(obj).estados.filter(s => s.nombre === nombre);
  const tiene = (obj, nombre, de) => marcas(obj, nombre).some(s => !de || s.origen === P(de).id);
  // Comprueba la marca al empezar el turno indicado (antes de pasar de él)
  async function en(desc, nombre, asalto, obj, marca, de, esperado) {
    await irA(nombre, asalto);
    chk(tiene(obj, marca, de) === esperado, `${desc}: al empezar el turno de ${nombre} (asalto ${asalto}) ${obj} ${esperado ? 'sigue' : 'ya no está'} ${marca}`);
  }

  async function escenarios() {
    res.fase = 'combates';
    // Orden: Ana 20, G1 15, G2 10 (Ana actúa primero)
    // A. Debilitar en su propio turno → hasta el principio de su siguiente turno
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await marcar('Ana', 'G1', 'debilitar');
    const s = marcas('G1', 'Debilitado')[0];
    chk(!!s && s.maestria === 'debilitar' && s.rondas === 1 && s.momento === 'inicio' && s.cuentaEn === P('Ana').id && s.origen === P('Ana').id && /desventaja en su próxima tirada de ataque/i.test(s.nota), 'Debilitar: la marca cuenta en el turno de Ana, al inicio, con su nota');
    await en('Debilitar en su turno', 'G1', 1, 'G1', 'Debilitado', 'Ana', true);
    await en('Debilitar en su turno', 'G2', 1, 'G1', 'Debilitado', 'Ana', true);
    await en('Debilitar en su turno', 'Ana', 2, 'G1', 'Debilitado', 'Ana', false);

    // B. Debilitar fuera de su turno (ataque de oportunidad en el turno de G1), Ana ya actuó → hasta su turno del asalto 2
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await irA('G1', 1); await marcar('Ana', 'G1', 'debilitar');
    await en('Debilitar fuera de turno (Ana ya actuó)', 'G2', 1, 'G1', 'Debilitado', 'Ana', true);
    await en('Debilitar fuera de turno (Ana ya actuó)', 'Ana', 2, 'G1', 'Debilitado', 'Ana', false);

    // C. Debilitar fuera de su turno antes de que Ana actúe en el asalto → termina al empezar su turno de ese mismo asalto
    await combate([['G1', 20], ['G2', 15], ['Ana', 10]]);
    await marcar('Ana', 'G1', 'debilitar');
    await en('Debilitar antes de que Ana actúe', 'G2', 1, 'G1', 'Debilitado', 'Ana', true);
    await en('Debilitar antes de que Ana actúe', 'Ana', 1, 'G1', 'Debilitado', 'Ana', false);

    // D. Molestar en su turno → hasta el final de su siguiente turno
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await marcar('Ana', 'G1', 'molestar');
    const mo = marcas('G1', 'Molestado')[0];
    chk(!!mo && mo.momento === 'fin' && mo.rondas === 1 && /Ana tiene ventaja/.test(mo.nota), 'Molestar: cuenta al final del turno de Ana, con su nota');
    await en('Molestar en su turno', 'G1', 1, 'G1', 'Molestado', 'Ana', true);
    await en('Molestar en su turno', 'Ana', 2, 'G1', 'Molestado', 'Ana', true);
    await en('Molestar en su turno', 'G1', 2, 'G1', 'Molestado', 'Ana', false);

    // E. Molestar fuera de turno antes de que Ana actúe → hasta el final de su turno de ese asalto
    await combate([['G1', 20], ['Ana', 15], ['G2', 10]]);
    await marcar('Ana', 'G1', 'molestar');
    await en('Molestar antes de que Ana actúe', 'Ana', 1, 'G1', 'Molestado', 'Ana', true);
    await en('Molestar antes de que Ana actúe', 'G2', 1, 'G1', 'Molestado', 'Ana', false);

    // F. Molestar fuera de turno cuando Ana ya actuó → hasta el final de su turno del asalto 2
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await irA('G2', 1); await marcar('Ana', 'G1', 'molestar');
    await en('Molestar con Ana ya actuada', 'Ana', 2, 'G1', 'Molestado', 'Ana', true);
    await en('Molestar con Ana ya actuada', 'G1', 2, 'G1', 'Molestado', 'Ana', false);

    // G. Ralentizar en su turno → hasta el principio de su siguiente turno
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await marcar('Ana', 'G1', 'ralentizar');
    await en('Ralentizar en su turno', 'G2', 1, 'G1', 'Ralentizado', 'Ana', true);
    await en('Ralentizar en su turno', 'Ana', 2, 'G1', 'Ralentizado', 'Ana', false);

    // H. Ralentizar de dos atacantes: la reducción no pasa de 3 m, pero dura mientras dure cualquiera de las dos
    //    Orden: Ana 20, Bea 18, G1 15. Ana marca en su turno (dura hasta el inicio de su turno del asalto 2);
    //    Bea marca en el suyo (dura hasta el inicio del turno de Bea del asalto 2). Entre el turno de Ana y el de Bea
    //    del asalto 2 sigue ralentizado por Bea.
    await combate([['Ana', 20], ['Bea', 18], ['G1', 15]]);
    await marcar('Ana', 'G1', 'ralentizar');
    await irA('Bea', 1); await marcar('Bea', 'G1', 'ralentizar');
    await irA('Ana', 2);
    chk(marcas('G1', 'Ralentizado').length >= 1, `Ralentizar de dos atacantes: al empezar el turno de Ana (asalto 2) sigue ralentizado por la marca de Bea (marcas: ${marcas('G1', 'Ralentizado').length})`);
    await irA('Bea', 2);
    chk(marcas('G1', 'Ralentizado').length === 0, 'Ralentizar de dos atacantes: al empezar el turno de Bea (asalto 2) ya no está ralentizado');
    // Al revés: la segunda marca dura menos que la primera. Orden Bea 20, Ana 15, G1 10. Ana marca en su turno
    // (dura hasta el inicio de su turno del asalto 2); Bea le acierta con un ataque de oportunidad en el turno de G1
    // (dura hasta el inicio del turno de Bea del asalto 2, que va antes). Entre el turno de Bea y el de Ana sigue ralentizado.
    await combate([['Bea', 20], ['Ana', 15], ['G1', 10]]);
    await irA('Ana', 1); await marcar('Ana', 'G1', 'ralentizar');
    await irA('G1', 1); await marcar('Bea', 'G1', 'ralentizar');
    await en('Ralentizar, la segunda dura menos', 'Bea', 2, 'G1', 'Ralentizado', 'Bea', false);
    chk(tiene('G1', 'Ralentizado', 'Ana'), 'Ralentizar, la segunda dura menos: al empezar el turno de Bea (asalto 2) sigue ralentizado por Ana');
    await en('Ralentizar, la segunda dura menos', 'Ana', 2, 'G1', 'Ralentizado', 'Ana', false);
    // Nunca más de 3 m: si hay dos marcas, la nota lo dice
    await combate([['Ana', 20], ['Bea', 18], ['G1', 15]]);
    await marcar('Ana', 'G1', 'ralentizar'); await irA('Bea', 1); await marcar('Bea', 'G1', 'ralentizar');
    chk(marcas('G1', 'Ralentizado').every(s => /nunca más de 3 m/.test(s.nota)), 'Ralentizar: la nota dice que la reducción es de 3 m');

    // I. La misma maestría dos veces del mismo atacante: no se duplica; de dos atacantes, una marca de cada uno
    await combate([['Ana', 20], ['Bea', 18], ['G1', 15]]);
    await marcar('Ana', 'G1', 'debilitar'); await marcar('Ana', 'G1', 'debilitar');
    chk(marcas('G1', 'Debilitado').length === 1, 'Debilitar dos veces del mismo atacante: una sola marca');
    await irA('Bea', 1); await marcar('Bea', 'G1', 'debilitar');
    chk(marcas('G1', 'Debilitado').length === 2, 'Debilitar de dos atacantes: una marca de cada uno');
    await en('Debilitar de dos atacantes', 'Ana', 2, 'G1', 'Debilitado', 'Ana', false);
    chk(tiene('G1', 'Debilitado', 'Bea'), 'Debilitar de dos atacantes: al empezar el turno de Ana sigue la de Bea');
    await en('Debilitar de dos atacantes', 'Bea', 2, 'G1', 'Debilitado', 'Bea', false);
    await marcar('Ana', 'G1', 'molestar'); await marcar('Bea', 'G1', 'molestar');
    chk(marcas('G1', 'Molestado').length === 2, 'Molestar de dos atacantes: una marca de cada uno (cada uno tiene su ventaja)');

    // J. Derribar: estado de derribado sin duración (hasta que se levante)
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await marcar('Ana', 'G1', 'derribar');
    const dr = P('G1').estados.find(x => x.id === 'derribado');
    chk(!!dr && dr.rondas == null, 'Derribar: G1 queda derribado sin límite de tiempo');
    await irA('Ana', 3);
    chk(P('G1').estados.some(x => x.id === 'derribado'), 'Derribar: sigue derribado dos asaltos después (hasta que se levante)');
    await marcar('Ana', 'G1', 'derribar');
    chk(P('G1').estados.filter(x => x.id === 'derribado').length === 1, 'Derribar dos veces: un solo estado de derribado');
    // Criatura inmune a derribado: avisa
    const inm = MONS.find(m => m.campos && m.campos.Inmunidades && /derribad/i.test(m.campos.Inmunidades.replace(/<[^>]+>/g, '')));
    if (inm) {
      enc.participantes.push(Object.assign(participanteDeMon(inm, 'Inmune'), {})); enc.combate.orden.push(P('Inmune').id);
      let aviso = ''; const t0 = window.toast; window.toast = m => { aviso = m; };
      try { await marcar('Ana', 'Inmune', 'derribar'); } finally { window.toast = t0; }
      chk(/inmune/.test(aviso), `Derribar a ${inm.nombre} (inmune): avisa («${aviso}»)`);
    }

    // K. Deshacer quita la marca
    await combate([['Ana', 20], ['G1', 15]]);
    await marcar('Ana', 'G1', 'debilitar');
    A.deshacer();
    chk(!P('G1').estados.length, 'Deshacer: la marca de Debilitar se quita');

    // L. El atacante cae o muere: sus marcas no se quedan para siempre
    //    (si muere ya no tiene «siguiente turno»; lo razonable es que se acaben cuando le tocaría)
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await marcar('Ana', 'G1', 'debilitar');
    P('Ana').pg = 0; P('Ana').muerte = { ok: 0, ko: 3 }; guardar();
    await irA('G2', 1);
    chk(tiene('G1', 'Debilitado', 'Ana'), 'Ana muere tras marcar: durante el asalto 1 la marca sigue');
    pasar();
    chk(turno() === 'G1' && enc.combate.asalto === 2 && !tiene('G1', 'Debilitado', 'Ana'), 'Ana muere tras marcar: al llegar a donde le habría tocado (asalto 2) la marca se acaba');
    // Un monstruo derrotado tampoco tiene turno: lo que cuenta en su turno se acaba cuando le habría tocado
    await combate([['G1', 20], ['Ana', 15], ['G2', 10]]);
    await irA('Ana', 1); accionCombate(enc, () => { P('Ana').estados.push(nuevoEstado('otro', { nombre: 'Prueba', rondas: 1, momento: 'fin', cuentaEn: P('G1').id })); });
    P('G1').derrotado = true; await irA('Ana', 2);
    chk(!P('Ana').estados.some(s => s.nombre === 'Prueba'), 'Lo que cuenta en el turno de un monstruo derrotado se acaba cuando le habría tocado');
    // Inconsciente (0 PG, no muerta): sigue teniendo turnos (tiradas contra muerte) y la marca se acaba al empezar su turno
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await marcar('Ana', 'G1', 'molestar'); P('Ana').pg = 0;
    await en('Ana inconsciente', 'G1', 2, 'G1', 'Molestado', 'Ana', false);

    // M. Se quita al atacante del encuentro: sus marcas se van con él
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await marcar('Ana', 'G1', 'debilitar');
    accionCombate(enc, () => quitarParticipante(enc, P('Ana').id));
    chk(!P('G1').estados.some(s => s.nombre === 'Debilitado'), 'Quitar a Ana del encuentro: su marca de Debilitar desaparece');

    // N. El objetivo derrotado no recibe turnos, pero la marca cuenta en el turno del atacante igual
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    await marcar('Ana', 'G1', 'debilitar'); P('G1').derrotado = true;
    await irA('Ana', 2);
    chk(!tiene('G1', 'Debilitado', 'Ana'), 'Objetivo derrotado: la marca se quita igual al empezar el turno de Ana');

    // O. No se puede marcar a uno mismo ni a los derrotados
    await combate([['Ana', 20], ['G1', 15], ['G2', 10]]);
    P('G2').derrotado = true;
    cerrarHojas(); A.maestriaMarcar({ dataset: { pid: P('Ana').id, m: 'debilitar' } });
    const objs = [...hojaActual().el.querySelectorAll('[data-a="maestriaOk"]')].map(b => partPorId(enc, b.dataset.obj).nombre);
    chk(objs.join() === 'G1', 'Al marcar solo salen criaturas válidas (ni ella misma ni los derrotados): ' + objs.join());
    cerrarHojas();
  }

  async function todo() {
    res.ok = []; res.fallos = []; res.fin = false;
    const antes = JSON.stringify(E);
    try {
      tablaArmas();
      await armasDeClases();
      await escenarios();
    } catch (e) { res.fallos.push('ERROR en ' + res.fase + ': ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
    cerrarHojas();
    E = completar(JSON.parse(antes)); guardar();
    res.fin = true;
    return res;
  }
  window.PRUEBA_MAESTRIAS = { todo, res };
})();
