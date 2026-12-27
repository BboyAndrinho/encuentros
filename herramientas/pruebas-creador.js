// Pruebas automáticas del creador de personajes y de la subida de nivel.
// Se cargan en la app abierta en localhost (no forman parte de la app publicada).
// Uso en la consola: await PRUEBAS.todo()  →  { creados, subidas, errores: [...] }
(function () {
  let semilla = 7;
  const rnd = () => { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const mezclar = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const tomar = (a, n) => mezclar(a).slice(0, n);
  let errores = [], avisos = [], ctx = '', probDote = 0.3, probCambio = 0.35;
  const fallo = m => { errores.push(ctx + ' → ' + m); };
  const MALO = /\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b/;
  function revisarVista(nombre, id) {
    let v;
    try { v = VISTAS[nombre](id); } catch (e) { fallo(`vista ${nombre} lanza ${e.message}`); return null; }
    if (!v || !v.html) { fallo(`vista ${nombre} vacía`); return null; }
    const txt = (v.html + (v.pie || '')).replace(/<[^>]+>/g, ' ');
    const m = txt.match(MALO); if (m) fallo(`vista ${nombre} muestra «${txt.slice(Math.max(0, m.index - 60), m.index + 30).replace(/\s+/g, ' ')}»`);
    revisarTexto(v.html + (v.pie || ''), nombre);
    return v;
  }

  // ---------- Cuadros de texto: texto roto y cosas que se salen de la pantalla del móvil ----------
  // Cada problema se apunta una sola vez (por fragmento), con dónde apareció primero.
  const textoVisto = new Set(), maquetaVista = new Set();
  let problemas = new Map(), revisarMaqueta = false;
  const problema = (tipo, frag, donde) => { const k = tipo + '|' + frag; if (!problemas.has(k)) problemas.set(k, { tipo, frag, donde: ctx + ' · ' + donde, veces: 0 }); problemas.get(k).veces++; };
  const REGLAS_TEXTO = [
    ['marca interna', /[\u0001-\u0006⟦⟧]/],
    ['viñeta sin convertir', /•/],
    ['palabras pegadas', /[a-záéíóúñ]{2}[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2}/],
    ['palabra partida con guion', /[a-záéíóúñ]{2}[-‑] [a-záéíóúñ]{2}/],
    ['palabra repetida', /(?:^|[^\p{L}])(\p{L}{2,}) \1(?![\p{L}])/iu],
    ['espacio antes de signo', /\p{L} [,.;:)](?!\d)/u],
    ['doble espacio', /\S {2,}\S/],
    ['texto escapado', /&(?:lt|gt|amp|quot);|<\/?[a-z]+>/],
    ['valor vacío', /: ?(?:,|\.|$)|\(\s*\)/]
  ];
  const plantilla = document.createElement('template');
  function revisarTexto(html, donde) {
    const clave = html.length + '|' + html.slice(0, 80) + html.slice(-80);
    if (textoVisto.has(clave)) return; textoVisto.add(clave);
    plantilla.innerHTML = html;
    const raiz = plantilla.content;
    // Nodos de texto
    const tw = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const t = n.nodeValue; if (!t.trim()) continue;
      if (n.parentElement && /^(SCRIPT|STYLE|TEXTAREA|OPTION)$/.test(n.parentElement.tagName)) continue;
      for (const [tipo, re] of REGLAS_TEXTO) {
        if (tipo === 'valor vacío' && !/\(\s*\)/.test(t)) continue;
        const m = t.match(re); if (m) problema(tipo, t.slice(Math.max(0, m.index - 40), m.index + 40).trim(), donde);
      }
    }
    // Párrafos: restos de tablas, vacíos, títulos sueltos
    raiz.querySelectorAll('p, li').forEach(p => {
      const t = p.textContent.trim();
      if (!t && !p.querySelector('img,svg,input,button,select')) problema('párrafo vacío', p.outerHTML.slice(0, 80), donde);
      else if (/^[\d\s+−–\-—/,.×d]+$/.test(t) && t.length >= 3 && !p.closest('.wz-tirada, .dados, button')) problema('fila de números suelta', t, donde);
    });
    // Etiquetas sin cerrar o mal anidadas (el navegador las «arregla» y el resultado cambia)
    const abiertas = (html.match(/<(p|strong|em|ul|li|table|div|details|summary)\b/g) || []).length, cerradas = (html.match(/<\/(p|strong|em|ul|li|table|div|details|summary)>/g) || []).length;
    if (abiertas !== cerradas) problema('etiquetas desparejadas', `${abiertas} abiertas / ${cerradas} cerradas`, donde);
    if (revisarMaqueta) maqueta(html, donde);
  }
  // Pinta el HTML en la pantalla (ancho de móvil) y busca lo que se sale por la derecha
  function maqueta(html, donde) {
    const clave = html.length + '|' + html.slice(0, 80) + html.slice(-80);
    if (maquetaVista.has(clave)) return; maquetaVista.add(clave);
    const vista = document.getElementById('vista'), antes = vista.innerHTML;
    vista.innerHTML = html;
    vista.querySelectorAll('details').forEach(d => { d.open = true; });
    const ancho = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > ancho + 1) problema('la página se sale de lado', `${document.documentElement.scrollWidth}px > ${ancho}px`, donde);
    vista.querySelectorAll('p, li, td, th, summary, small, b, span, label, h3, h4, .wz-op, .chip').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > ancho + 1) problema('texto cortado por la derecha', (el.className ? '.' + el.className + ' ' : '') + el.textContent.trim().slice(0, 60), donde);
    });
    vista.querySelectorAll('.srd-tabla-caja').forEach(c => { if (c.scrollWidth > c.clientWidth + 1) problema('tabla más ancha que la pantalla (hay que deslizar)', c.textContent.trim().slice(0, 60), donde); });
    vista.innerHTML = antes;
  }
  // Todas las fichas de conjuro, especie, dote, trasfondo y rasgo de clase, una por una
  function revisarFichas() {
    ctx = 'fichas';
    for (const s of SRD.conjuros) { revisarVista('conjuro', s.id); }
    for (const m of SRD.monstruos) { ctx = 'bestiario ' + m.nombre; revisarVista('monstruo', m.id); }
    ctx = 'fichas'; revisarVista('estados');
    for (const c of CR.clases) for (const r of [...c.rasgos, ...c.subclase.rasgos]) revisarTexto(`<details class="regla" open><summary>${r.nombre}</summary><div class="cuerpo">${r.html}</div></details>`, `rasgo ${c.nombre} / ${r.nombre}`);
    for (const e of CR.especies) for (const r of e.rasgos) revisarTexto(`<div class="cuerpo">${r.html}</div>`, `especie ${e.nombre} / ${r.nombre}`);
    for (const d of CR.dotes) revisarTexto(`<div class="wz-det">${d.html}</div>`, `dote ${d.nombre}`);
    for (const d of CR.invocaciones) revisarTexto(`<div class="wz-det">${d.html}</div>`, `invocación ${d.nombre}`);
    for (const d of CR.metamagia) revisarTexto(`<div class="wz-det">${d.html}</div>`, `metamagia ${d.nombre}`);
  }
  const lista = (cid, nivel) => CONJS.filter(x => x.nivel === nivel && (x.clases || []).some(k => slug(k) === cid));
  const tirada4d6 = () => { const d = [1, 2, 3, 4].map(() => 1 + Math.floor(rnd() * 6)).sort((a, b) => a - b); return d[1] + d[2] + d[3]; };

  // Usos de los atributos de especie, copiados del SRD (págs. 90-93) aparte del código de la app
  function revisarEspecie(pj) {
    const n = pj.nivel || 1, bc = 2 + Math.floor((n - 1) / 4), li = pj.hoja.linaje, esp = {};
    if (pj.hoja.especie === 'draconido') { esp['Ataque de aliento'] = [bc, 'largo']; if (n >= 5) esp['Vuelo dracónico'] = [1, 'largo']; }
    if (pj.hoja.especie === 'enano') esp['Afinidad con la piedra'] = [bc, 'largo'];
    if (li === 'gnomo-de-los-bosques') esp['Hablar con los animales (sin espacio)'] = [bc, 'largo'];
    if (pj.hoja.especie === 'orco') { esp['Aguante incansable'] = [1, 'largo']; esp['Descarga de adrenalina'] = [bc, 'corto']; }
    const G = { 'abrasion-del-fuego': 'Abrasión del fuego', 'caida-de-las-colinas': 'Caída de las colinas', 'excursion-de-las-nubes': 'Excursión de las nubes', 'frio-de-la-escarcha': 'Frío de la escarcha', 'resistencia-de-la-piedra': 'Resistencia de la piedra', 'trueno-de-la-tormenta': 'Trueno de la tormenta' };
    if (pj.hoja.especie === 'goliat') { esp[G[li]] = [bc, 'largo']; if (n >= 5) esp['Forma grande'] = [1, 'largo']; }
    const C = { 'alto-elfo': ['Detectar magia', 'Paso brumoso'], drow: ['Fuego feérico', 'Oscuridad'], 'elfo-de-los-bosques': ['Zancada prodigiosa', 'Pasar sin rastro'], abisal: ['Rayo nauseabundo', 'Inmovilizar persona'], ctonico: ['Falsa vida', 'Rayo debilitador'], infernal: ['Reprensión infernal', 'Oscuridad'] }[li];
    if (C) { if (n >= 3) esp[C[0] + ' (sin espacio)'] = [1, 'largo']; if (n >= 5) esp[C[1] + ' (sin espacio)'] = [1, 'largo']; }
    const deClase = new Set((RECURSOS_CLASE[pj.hoja.clase] || []).map(d => d.clave)), hay = pj.recursos.filter(r => !deClase.has(r.clave));
    const txt = o => JSON.stringify(Object.entries(o).sort()), real = Object.fromEntries(hay.map(r => [r.nombre, [r.max, reglaRecurso(r, pj)]]));
    if (txt(real) !== txt(esp) || hay.length !== Object.keys(esp).length) fallo(`recursos de especie a nivel ${n}: ${txt(real)}, esperados ${txt(esp)}`);
  }
  // ---------- Creación ----------
  function crear(cid, eid, tid, opc = {}) {
    ctx = `crear ${cid}/${eid}/${tid}`;
    E.borradorPJ = wzNuevo();
    const w = WZ(), c = CR.clases.find(x => x.id === cid), t = CR.trasfondos.find(x => x.id === tid), e = CR.especies.find(x => x.id === eid);
    // Paso 0: clase
    w.clase = cid; w.paso = 0; revisarVista('crear');
    w.habClase = tomar(opcionesHabClase(c).filter(h => !t.habilidades.some(x => norm(x) === norm(h))), nHabClase(c));
    const eh = eleccionHerr(c.herramientas); if (eh) w.herrClase = tomar(HERR().filter(eh.filtro).map(h => h.nombre).filter(n => rnd() < 0.3 || norm(n) !== norm(t.herramienta)), eh.n);
    if (ORDENES[cid]) w.ordenClase = opc.orden || pick(ORDENES[cid].ops)[0];
    if (nMaestria(cid, 1)) w.maestria = tomar(CR.armas.filter(FILTRO_MAESTRIA[cid] || (() => true)).map(a => a.nombre), nMaestria(cid, 1));
    if (cid === 'brujo') w.invoc = [opc.invoc || pick(CR.invocaciones.filter(i => !invocacionValida(i, 1, [], []))).id];
    w.equipoClase = opc.equipo || pick(Object.keys(c.equipoOpciones));
    revisarVista('crear'); if (wzFalta(0)) fallo('paso 0: ' + wzFalta(0));
    // Paso 1: trasfondo
    w.trasfondo = tid; w.paso = 1;
    const et = eleccionHerr(t.herramienta); if (et) w.herrTras = tomar(HERR().filter(et.filtro).map(h => h.nombre).filter(n => !(w.herrClase || []).includes(n)), et.n);
    w.equipoTras = pick(Object.keys(t.equipoOpciones));
    const v1 = revisarVista('crear'); if (wzFalta(1)) fallo('paso 1: ' + wzFalta(1));
    const repe = [c.herramientas && !eleccionHerr(c.herramientas) ? herrFija(c.herramientas) : null, ...(w.herrClase || [])].filter(Boolean).map(norm)
      .filter(n => n === norm(herrFija(t.herramienta)) || (w.herrTras || []).map(norm).includes(n));
    if (repe.length && !(v1 && /está repetida/.test(v1.html))) fallo('sin aviso de herramienta repetida');
    if (!repe.length && v1 && /está repetida/.test(v1.html)) fallo('aviso de herramienta repetida sin motivo');
    // Paso 2: especie
    w.especie = eid; w.paso = 2;
    if (e.linaje) { w.linaje = opc.linaje || pick(e.linaje.opciones).id; if (e.linaje.aptitud) w.aptitud = pick(['int', 'sab', 'car']); }
    if (e.tamanos.length > 1) w.tamano = pick(e.tamanos);
    const comp = () => wzCompetencias();
    if (eid === 'elfo') {
      let ops = SENTIDOS_AGUDOS.filter(h => !comp().has(norm(h)));
      if (!ops.length) { // ya tiene las tres: la app debe avisar y el usuario cambia una de la clase
        if (!/Sentidos agudos/.test(wzFalta(2))) fallo('sin aviso de Sentidos agudos: ' + wzFalta(2));
        const i = w.habClase.findIndex(h => SENTIDOS_AGUDOS.includes(h));
        w.habClase[i] = pick(opcionesHabClase(c).filter(h => !comp().has(norm(h)) && !SENTIDOS_AGUDOS.includes(h)));
        ops = SENTIDOS_AGUDOS.filter(h => !comp().has(norm(h)));
      }
      w.habEspecie = pick(ops);
    }
    if (eid === 'humano') {
      w.habEspecie = pick(CR.habilidades.map(h => h.nombre).filter(h => !comp().has(norm(h))));
      w.doteHumano = opc.doteHumano || pick(CR.dotes.filter(d => d.categoria === 'origen')).id;
      const dh = CR.dotes.find(d => d.id === w.doteHumano);
      if (dh.id === t.doteId && !dh.repetible) { // la misma dote que el trasfondo: la app debe impedirlo
        if (!/Versátil/.test(wzFalta(2))) fallo('deja repetir la dote de origen ' + dh.id);
        w.doteHumano = pick(CR.dotes.filter(d => d.categoria === 'origen' && d.id !== t.doteId)).id;
      }
      if (w.doteHumano === 'habilidoso') {
        const nh = opc.nHab ?? Math.floor(rnd() * 4);
        w.habDote = tomar(CR.habilidades.map(h => h.nombre).filter(h => !comp().has(norm(h))), nh);
        const ya = wzHerramientas();
        w.herrDote = tomar(HERR().map(h => h.nombre).filter(n => !ya.has(norm(n))), 3 - nh);
        if (w.herrDote.length && rnd() < 0.3) w.herrDote[0] = 'Herramienta inventada ' + Math.floor(rnd() * 100);
      }
    }
    revisarVista('crear'); if (wzFalta(2)) fallo('paso 2: ' + wzFalta(2));
    // Paso 3: características
    w.paso = 3; revisarVista('crear');
    w.tiradas = (opc.tiradas || [1, 2, 3, 4, 5, 6].map(tirada4d6)).map(String);
    if (rnd() < 0.3) w.orden = mezclar(wzOrden());
    w.modoBonus = rnd() < 0.3 ? '111' : '21';
    if (w.modoBonus === '21' && rnd() < 0.5) { const cs = mezclar(t.caracteristicas); w.bonus2 = cs[0]; w.bonus1 = cs[1]; }
    revisarVista('crear'); if (wzFalta(3)) fallo('paso 3: ' + wzFalta(3));
    // Paso 4: pericia, estilo, conjuros
    w.paso = 4; revisarVista('crear');
    if (cid === 'picaro') w.pericia = tomar([...comp().values()].map(x => x.nombre), 2);
    if (wzEstilo1()) w.estilo = opc.estilo || pick(CR.dotes.filter(d => d.categoria === 'estilo-de-combate')).id;
    const magia = wzMagiaDotes();
    for (const m of magia) { if (!m.fija) m.est.lista = pick(LISTAS_MAGIA.map(x => x[0]).filter(k => !magia.some(o => o !== m && o.lista === k))); m.est.apt = pick(['int', 'sab', 'car']); }
    const grupos = wzGruposConj(), usados = new Set(wzConjFijos());
    for (const g of grupos) {
      const ops = CONJS.filter(g.filtro || (x => x.nivel === g.nivel && (x.clases || []).some(k => slug(k) === g.lista))).map(x => x.id).filter(id => !usados.has(id));
      const sel = tomar(ops, g.n); if (sel.length < g.n) fallo(`grupo ${g.titulo}: solo hay ${sel.length} de ${g.n}`);
      g.elegidos.splice(0, g.elegidos.length, ...sel); sel.forEach(id => usados.add(id));
    }
    revisarVista('crear'); if (wzFalta(4)) fallo('paso 4: ' + wzFalta(4));
    w.paso = 5; w.alineamiento = pick(CR.alineamientos).abr; revisarVista('crear'); if (wzFalta(5)) fallo('paso 5: ' + wzFalta(5));
    w.paso = 6; w.nombre = `Prueba ${cid} ${eid}`; w.idiomas = tomar(CR.idiomas.estandar.filter(i => i !== 'Común'), 2); 
    if (cid === 'picaro') { // Jerga de ladrones: la jerga y otro idioma a elegir
      if (!/Jerga de ladrones/.test(wzFalta(6))) fallo('no pide el idioma de Jerga de ladrones');
      w.idiomaClase = tomar([...CR.idiomas.estandar, ...CR.idiomas.inusuales].filter(i => !['Común', 'Jerga de ladrones', ...w.idiomas].includes(i)), 1);
    }
    revisarVista('crear'); if (wzFalta(6)) fallo('paso 6: ' + wzFalta(6));
    w.paso = 7; revisarVista('crear');
    // Lo que debería salir
    const h = wzHoja();
    const esperadas = w.habClase.length + 2 + (w.habEspecie ? 1 : 0) + (w.doteHumano === 'habilidoso' ? w.habDote.length : 0);
    const conjEsperados = wzConjElegidos().length;
    if (h.velocidad !== ((wzLinaje() || {}).velocidad || e.velocidad)) fallo('velocidad');
    const antes = E.personajes.length;
    try { A.wzCrear(); } catch (er) { fallo('wzCrear lanza ' + er.message); return null; }
    if (E.personajes.length !== antes + 1) { fallo('no se creó el personaje'); return null; }
    const pj = E.personajes[E.personajes.length - 1];
    if (pj.hoja.habilidades.length !== esperadas) fallo(`habilidades ${pj.hoja.habilidades.length} de ${esperadas} (${pj.hoja.habilidades.join(', ')})`);
    const nIdi = { picaro: 5, druida: 4 }[cid] || 3;
    if (pj.hoja.idiomas.length !== nIdi || new Set(pj.hoja.idiomas).size !== nIdi) fallo(`idiomas: ${pj.hoja.idiomas.join(', ')} (esperados ${nIdi})`);
    revisarEspecie(pj);
    if (faltanIdiomas(pj)) fallo('avisa de idiomas que no faltan');
    if (pj.conjuros.length !== conjEsperados) fallo(`conjuros ${pj.conjuros.length} de ${conjEsperados}`);
    if (!(pj.ca >= 1 && pj.ca <= 21)) fallo('CA rara ' + pj.ca);
    // CA calculada a mano, independiente de la app
    const md = k => modDe(pj[k]), arm = ARMADURAS.find(a => a.id === pj.hoja.armadura);
    let caEsp = arm ? arm.base + (arm.tipo === 'ligera' ? md('des') : arm.tipo === 'media' ? Math.min(2, md('des')) : 0)
      : Math.max(10 + md('des'), cid === 'barbaro' ? 10 + md('des') + md('con') : 0, cid === 'monje' ? 10 + md('des') + md('sab') : 0);
    if (pj.hoja.escudo) caEsp += 2;
    if (arm && pj.hoja.dotes.some(d => d.id === 'defensa')) caEsp += 1;
    if (pj.ca !== caEsp) fallo(`CA ${pj.ca}, esperada ${caEsp}`);
    if (pj.hoja.armadura !== armaduraInicial(pj.hoja.equipo[0])) fallo('armadura inicial');
    // Cambiar de armadura en la hoja recalcula la CA
    if (rnd() < 0.3) {
      const nueva = pick([null, ...ARMADURAS.map(a => a.id)]);
      C.hojaArmadura({ dataset: { id: pj.id }, value: nueva || '' }); C.hojaEscudo({ dataset: { id: pj.id }, checked: rnd() < 0.5 });
      if (pj.ca !== caPJ(pj).total) fallo('CA tras cambiar armadura');
      revisarVista('hoja', pj.id);
    }
    if (cid === 'explorador' && !pj.conjuros.includes('marca-del-cazador')) fallo('sin marca del cazador');
    if (!(pj.pgMax >= 1)) fallo('PG raros ' + pj.pgMax);
    for (const [k] of CARS_PJ) if (!(pj[k] >= 3 && pj[k] <= 20)) fallo(`${k} = ${pj[k]}`);
    if (cid === 'picaro' && pj.hoja.pericia.length !== 2) fallo('pericia ' + pj.hoja.pericia.length);
    // Inventario: monedas = las po del equipo elegido; cada objeto con nombre y cantidad
    const poEsp = [c.equipoOpciones[w.equipoClase], t.equipoOpciones[w.equipoTras]].reduce((s, x) => s + [...String(x).matchAll(/(\d+) po\b/g)].reduce((a, m) => a + +m[1], 0), 0);
    if (totalMonedas(pj.hoja.monedas) !== poEsp * 100) fallo(`monedas ${fmtMonedas(pj.hoja.monedas)}, esperadas ${poEsp} po`);
    if (pj.hoja.inventario.some(it => !it.n || !(it.c >= 1) || /\b(de tu elección|el mismo que arriba|que has elegido)\b|^\d|\bpo$/i.test(it.n))) fallo('inventario raro: ' + pj.hoja.inventario.map(it => it.c + '× ' + it.n).join(', '));
    if (/^[AB]$/.test(w.equipoClase) && c.equipoOpciones[w.equipoClase].split(',').length > 1 && !pj.hoja.inventario.length) fallo('inventario vacío');
    if (rnd() < 0.3) { // dinero: añadir y quitar con cambio
      const antes = totalMonedas(pj.hoja.monedas), k = pick(MONEDAS)[0], n = 1 + Math.floor(rnd() * 30);
      const ok = pagarMonedas(pj.hoja.monedas, n, k);
      if (ok && totalMonedas(pj.hoja.monedas) !== antes - n * VALOR_MONEDA[k]) fallo('pagar ' + n + ' ' + k + ' descuadra');
      if (!ok && antes >= n * VALOR_MONEDA[k]) fallo('no deja pagar ' + n + ' ' + k);
      if (Object.values(pj.hoja.monedas).some(x => x < 0 || !Number.isInteger(x))) fallo('monedas negativas');
    }
    revisarVista('hoja', pj.id);
    return pj;
  }

  // ---------- Subida de nivel ----------
  function subir(pj, opc = {}) {
    const c = clasePJ(pj);
    ctx = `subir ${pj.nombre} ${pj.nivel}→${pj.nivel + 1}`;
    A.subirNivel({ dataset: { id: pj.id } });
    const s = SU(), p = planSubida(pj);
    if (!s) { fallo('no hay subida'); return false; }
    revisarVista('subir', pj.id);
    const hayEleccion = p.mejora || p.don || p.estilo || p.pericia || p.idiomas || p.maestria || p.invoc || p.trucos || p.conjuros;
    if (hayEleccion && !suFalta(pj)) fallo('deja confirmar sin elegir');
    if (rnd() < 0.4) { s.pgModo = 'tirada'; s.pgTirada = String(1 + Math.floor(rnd() * dadoGolpe(c))); }
    const tomadas = new Set((pj.hoja.dotes || []).map(d => d.id));
    const conocidos = new Set(pj.conjuros || []);
    const usarConj = id => conocidos.add(id);
    const elegirDote = (r, filtro) => {
      const otras = Object.values(s.ranuras).map(x => x !== r && x.dote).filter(Boolean);
      const ops = CR.dotes.filter(d => filtro(d) && (d.repetible || (!tomadas.has(d.id) && !otras.includes(d.id))) && cumpleReq(d, p.c, p.n, suCaracteristicas(pj)) && (d.id !== 'iniciado-en-la-magia' || listasIniciado(pj).length < 3));
      if (!ops.length) { fallo('sin dotes posibles'); return; }
      const d = opc.dote && ops.find(x => x.id === opc.dote) || pick(ops); r.dote = d.id;
      const au = aumentoDote(d); if (au) r.car = pick(au.opciones.filter(k => (pj[k] ?? 10) < au.max)) || au.opciones[0];
      if (d.id === 'iniciado-en-la-magia') {
        const usadas = (pj.hoja.magia || []).map(m => m.lista);
        r.lista = pick(LISTAS_MAGIA.map(x => x[0]).filter(k => !usadas.includes(k))); r.apt = pick(['int', 'sab', 'car']);
        r.T = tomar(lista(r.lista, 0).map(x => x.id).filter(i => !conocidos.has(i)), 2); r.T.forEach(usarConj);
        r.C = tomar(lista(r.lista, 1).map(x => x.id).filter(i => !conocidos.has(i)), 1); r.C.forEach(usarConj);
      }
      if (d.id === 'habilidoso') { const comp = new Set((pj.hoja.habilidades || []).map(norm)); r.hab = tomar(CR.habilidades.map(h => h.nombre).filter(h => !comp.has(norm(h))), 3); }
    };
    if (p.mejora) {
      const r = s.ranuras.mejora;
      if (rnd() < probDote || opc.dote) { r.tipo = 'dote'; elegirDote(r, d => d.categoria !== 'don-epico' && d.id !== 'mejora-de-caracteristica'); }
      else {
        r.tipo = 'car'; r.modo = rnd() < 0.5 ? '2' : '11';
        const ok = CARS_PJ.map(([k]) => k).filter(k => (pj[k] ?? 10) <= (r.modo === '2' ? 18 : 19));
        const pref = (pj.hoja.orden || ok).filter(k => ok.includes(k));
        r.a = pref[0]; if (r.modo === '11') r.b = pref[1];
      }
    }
    if (p.don) elegirDote(s.ranuras.don, () => true);
    if (p.estilo) {
      const r = s.ranuras.estilo, alt = p.estilo.nombre === 'Estilo de combate' && (c.id === 'paladin' || c.id === 'explorador');
      if (alt && rnd() < 0.4) { r.tipo = 'trucos'; r.T = tomar(lista(c.id === 'paladin' ? 'clerigo' : 'druida', 0).map(x => x.id).filter(i => !conocidos.has(i)), 2); r.T.forEach(usarConj); }
      else elegirDote(r, d => d.categoria === 'estilo-de-combate');
    }
    if (p.idiomas) { const sabe = new Set((pj.hoja.idiomas || []).map(norm)); s.idiomas = tomar([...CR.idiomas.estandar, ...CR.idiomas.inusuales].filter(i => !sabe.has(norm(i))), p.idiomas); }
    if (p.terreno) s.terreno = pick(Object.keys(TERRENOS_DRUIDA));
    if (p.habExtra) { const comp = new Set(pj.hoja.habilidades.map(norm)); s.nHab = tomar(CR.habilidades.map(h => h.nombre).filter(h => !comp.has(norm(h))), p.habExtra); }
    if (p.pericia) s.pericia = tomar(opcionesPericia(pj, p), p.pericia);
    // Cambios opcionales: a veces quita algo (como haría un jugador)
    const q = suQ();
    if (probCambio) for (const cb of suCambios(pj)) if (rnd() < probCambio) {
      const ok = cb.items.filter(it => !it.no); if (!ok.length) continue;
      const n = cb.max === 1 ? 1 : 1 + Math.floor(rnd() * Math.min(cb.max, 3));
      q[cb.k] = tomar(ok, n).map(it => it.v);
      if (cb.k === 'estilo') {
        const ya = pj.hoja.dotes.map(d => d.id), d = pick(CR.dotes.filter(d => d.categoria === 'estilo-de-combate' && !ya.includes(d.id) && !suDotesRanuras(p).includes(d.id)));
        if (d) s.nEstilo = [d.id]; else { if (!/desmarca/.test(revisarVista('subir', pj.id).html)) fallo('sin aviso de estilo agotado'); q.estilo = []; }
      }
    }
    const rellenar = () => {
      const tot = suTot(p);
      ['nTrucos', 'nTrucosAlt', 'nConj', 'nInvoc', 'nMaestria', 'nMeta', 'grimT', 'grimR', 'cArc', 'cDesc', ...(pj.hoja.magia || []).map((_, i) => 'cMag' + i)].forEach(k => { s[k] = []; });
      if (tot.maestria) s.nMaestria = tomar(CR.armas.filter(FILTRO_MAESTRIA[c.id] || (() => true)).map(a => a.nombre).filter(n => !(pj.hoja.maestria || []).includes(n)), tot.maestria);
      if (tot.meta) s.nMeta = tomar(CR.metamagia.map(m => m.id).filter(i => !(pj.hoja.metamagia || []).includes(i)), tot.meta);
      const conocidasInv = (pj.hoja.invocaciones || []).filter(i => !q.invoc.includes(i));
      for (let i = 0; i < tot.invoc; i++) {
        const trucos = [...(pj.conjuros || []).filter(x => !q.trucos.includes(x) && !suFueraRasgos(q).includes(x)), ...s.nTrucos];
        const ops = CR.invocaciones.filter(inv => !s.nInvoc.includes(inv.id) && (inv.repetible || !(pj.hoja.invocaciones || []).includes(inv.id)) && !invocacionValida(inv, p.n, [...conocidasInv, ...s.nInvoc], trucos));
        if (!ops.length) { fallo('sin invocaciones posibles'); break; }
        s.nInvoc.push(pick(ops).id);
      }
      const nG = suGrupos(pj).length;
      for (let i = 0; i < nG; i++) {
        const g = suGrupos(pj)[i];
        const sel = tomar(CONJS.filter(y => g.filtro(y) && !g.bloq.has(y.id)).map(y => y.id), g.nEf);
        g.elegidos.splice(0, g.elegidos.length, ...sel);
        if (g.nEf < g.n) avisos.push(`${ctx}: ${g.titulo} limitado a ${g.nEf}/${g.n}`);
      }
    };
    rellenar();
    // Si al quitar algo una invocación deja de cumplir sus requisitos, la app debe avisar; el jugador lo deshace
    if (/requiere|Desmarca ese cambio/.test(suFalta(pj))) { avisos.push(ctx + ': ' + suFalta(pj)); q.trucos = []; q.invoc = []; Object.keys(q).filter(k => /^magia/.test(k)).forEach(k => { q[k] = []; }); rellenar(); }
    const autoEsperados = p.auto.map(a => a.id);
    if (opc.extra) opc.extra(pj, s, p);
    revisarVista('subir', pj.id);
    const f = suFalta(pj); if (f) { fallo('falta: ' + f); E.subidaPJ = null; return false; }
    const antes = { n: pj.nivel, pg: pj.pgMax, conj: (pj.conjuros || []).length, ca: pj.ca, cars: Object.fromEntries(CARS_PJ.map(([k]) => [k, pj[k]])) };
    const pgGana = suPG(pj).total, caPrevista = caPJ(pj, { cars: suCaracteristicas(pj), n: p.n, dotes: suDotesFinales(pj, p) }).total;
    const quitados = { conj: [...q.trucos, ...q.conj, ...q.arcanum, ...suFueraRasgos(q)], invoc: [...q.invoc], meta: [...q.meta], maestria: [...q.maestria], estilo: [...q.estilo] };
    const nuevosConj = suGrupos(pj).filter(g => !g.libro).flatMap(g => g.elegidos), nInv = (pj.hoja.invocaciones || []).length, nuevasInv = s.nInvoc.length;
    try { A.suConfirmar(); } catch (er) { fallo('suConfirmar lanza ' + er.message + ' ' + (er.stack || '').split('\n')[1]); return false; }
    if (pj.nivel !== antes.n + 1) fallo('el nivel no sube');
    revisarEspecie(pj);
    if (pj.pgMax !== antes.pg + pgGana || pgGana < 1) fallo(`PG ${antes.pg} → ${pj.pgMax} (gana ${pgGana})`);
    for (const [k] of CARS_PJ) if (!(pj[k] >= 3 && pj[k] <= 30)) fallo(`${k} = ${pj[k]}`);
    if (new Set(pj.conjuros).size !== pj.conjuros.length) fallo('conjuros repetidos');
    if (pj.ca !== caPrevista || pj.ca !== caPJ(pj).total) fallo(`CA ${antes.ca} → ${pj.ca} (prevista ${caPrevista})`);
    const siguen = quitados.conj.filter(i => pj.conjuros.includes(i) && !nuevosConj.includes(i) && !conjSiempre(c.id, pj.nivel, pj.hoja).some(x => x.id === i));
    if (siguen.length) fallo('no quitó ' + siguen);
    if (quitados.conj.length && !nuevosConj.length) fallo('quitó conjuros sin elegir otros');
    if ((pj.hoja.invocaciones || []).length !== nInv - quitados.invoc.length + nuevasInv) fallo(`invocaciones ${nInv} - ${quitados.invoc.length} + ${nuevasInv} ≠ ${(pj.hoja.invocaciones || []).length}`);
    if (quitados.meta.some(i => (pj.hoja.metamagia || []).includes(i))) fallo('no quitó metamagia');
    if (quitados.maestria.some(i => (pj.hoja.maestria || []).includes(i))) fallo('no quitó maestría');
    if (quitados.estilo.some(i => pj.hoja.dotes.some(d => d.id === i))) fallo(`no quitó el estilo ${quitados.estilo} → ${JSON.stringify(pj.hoja.dotes.map(d => d.id + '/' + d.origen))} nuevo ${s.nEstilo} ranuras ${JSON.stringify(Object.fromEntries(Object.entries(s.ranuras).map(([k, r]) => [k, r.tipo + ':' + r.dote])))}`);
    const noRep = pj.hoja.dotes.map(d => d.id).filter(i => !(CR.dotes.find(x => x.id === i) || {}).repetible);
    if (new Set(noRep).size !== noRep.length) fallo('dote repetida: ' + noRep.join(','));
    if (new Set(pj.hoja.metamagia || []).size !== (pj.hoja.metamagia || []).length) fallo('metamagia repetida');
    if (new Set(pj.hoja.maestria || []).size !== (pj.hoja.maestria || []).length) fallo('maestría repetida');
    const faltanAuto = autoEsperados.filter(i => !pj.conjuros.includes(i)); if (faltanAuto.length) fallo('faltan conjuros automáticos ' + faltanAuto);
    const deberia = conjSiempre(c.id, pj.nivel, pj.hoja).map(x => x.id).filter(i => !pj.conjuros.includes(i)); if (deberia.length) fallo('no tiene ' + deberia.join(', '));
    // Iniciado en la magia: siempre 2 trucos y 1 conjuro de su lista, y todos los tiene
    for (const m of pj.hoja.magia || []) { const l = [...m.trucos, ...m.conjuros]; if (m.trucos.some(i => CONJ.get(i).nivel) || m.conjuros.some(i => CONJ.get(i).nivel !== 1) || l.some(i => !enListaDe(CONJ.get(i), m.lista)) || new Set(l).size !== l.length) fallo('Iniciado en la magia mal: ' + l); if (l.some(i => !pj.conjuros.includes(i))) fallo('le falta un conjuro de Iniciado en la magia: ' + l.filter(i => !pj.conjuros.includes(i))); }
    if (c.id === 'bardo' && pj.nivel >= 6 && conjDescub(pj).length !== 2) fallo('Descubrimientos mágicos: ' + conjDescub(pj));
    window.CAMBIOS_RASGOS = (window.CAMBIOS_RASGOS || 0) + suFueraRasgos(q).length;
    if (p.capstone) p.capstone.forEach(k => { if (pj[k] !== Math.max(antes.cars[k], Math.min(25, antes.cars[k] + 4))) fallo(`campeón ${k} ${antes.cars[k]} → ${pj[k]}`); });
    if (p.metamagia && (pj.hoja.metamagia || []).length !== { 2: 2, 10: 4, 17: 6 }[p.n]) fallo('metamagia ' + (pj.hoja.metamagia || []).length);
    if (p.arcanum && !(pj.hoja.arcanum || []).every(i => pj.conjuros.includes(i) && CONJ.get(i))) fallo('arcanum');
    if (c.id === 'brujo' && p.n >= 17 && (pj.hoja.arcanum || []).length !== 4) fallo('arcanum ' + (pj.hoja.arcanum || []).length);
    if (new Set(pj.hoja.habilidades.map(norm)).size !== pj.hoja.habilidades.length) fallo('habilidades repetidas');
    if (new Set(pj.hoja.pericia.map(norm)).size !== pj.hoja.pericia.length) fallo('pericia repetida');
    revisarVista('hoja', pj.id);
    return true;
  }

  // Toca todas las opciones desplegables de la pantalla, una a una, y mira que se abra su texto y no salga más de un botón de «Leer»
  function tocarOpciones(donde) {
    const vista = document.getElementById('vista'), claves = [...vista.querySelectorAll('.wz-op-caja > .wz-op')].map(b => b.dataset.o);
    if (vista.querySelector('.wz-leer')) fallo(donde + ': queda un botón Leer');
    let n = 0;
    for (const k of claves) {
      const b = () => [...vista.querySelectorAll('.wz-op-caja > .wz-op')].find(x => x.dataset.o === k);
      let e = b(); if (!e) continue;
      const estaba = e.closest('.wz-op-caja').classList.contains('abierta');
      if (!estaba) { const el = e; A[el.dataset.a](el); e = b(); }
      n++;
      const caja = e && e.closest('.wz-op-caja'), det = caja && caja.querySelector('.wz-op-det');
      if (!det) { fallo(`${donde}: «${k}» no se despliega al tocarla`); continue; }
      const t = det.textContent.trim();
      if (t.length < 25) fallo(`${donde}: «${k}» se despliega con muy poco texto: ${t}`);
      if (det.closest('button')) fallo(`${donde}: «${k}» texto dentro de un botón`);
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) fallo(`${donde}: «${k}» se sale de lado`);
    }
    return n;
  }
  // Chips de habilidades y de maestría: al marcarlos tiene que salir lo que hacen
  function tocarChips(donde, accion, k) {
    const vista = document.getElementById('vista'); let n = 0;
    const vs = [...vista.querySelectorAll(`.chip[data-a="${accion}"][data-k="${k}"]`)].filter(b => !b.disabled && !b.classList.contains('on')).map(b => b.dataset.v);
    for (const v of vs) {
      const b = () => [...vista.querySelectorAll(`.chip[data-a="${accion}"][data-k="${k}"]`)].find(x => x.dataset.v === v);
      const on = [...vista.querySelectorAll(`.chip.on[data-a="${accion}"][data-k="${k}"]`)]; on.forEach(x => { const y = [...vista.querySelectorAll(`.chip.on[data-a="${accion}"][data-k="${k}"]`)].find(z => z.dataset.v === x.dataset.v); if (y && accion !== 'wzSet') A[accion](y); });
      A[accion](b()); n++;
      if (![...vista.querySelectorAll('.det-elegidas p')].some(p => p.textContent.startsWith(v) && p.textContent.length > v.length + 25)) fallo(`${donde}: «${v}» no se explica al marcarla`);
    }
    return n;
  }
  function toques() {
    errores = []; const r = {}, rutaBuena = ruta; let donde = { v: "crear", id: "" }; ruta = () => donde; navegarBueno = navegar; navegar = () => {};
    const nuevo = o => { E.borradorPJ = wzNuevo(); Object.assign(WZ(), o); };
    for (const c of CR.clases) { ctx = 'toques ' + c.nombre; nuevo({ clase: c.id }); A.wzSet({ dataset: { k: 'clase', v: c.id } }); WZ().paso = 0; render();
      r[c.id] = [tocarOpciones('clase'), tocarChips('habilidades', 'wzHab', 'habClase'), tocarChips('maestría', 'wzLista', 'maestria')]; }
    for (const t of CR.trasfondos) { ctx = 'toques ' + t.nombre; nuevo({ clase: 'guerrero', trasfondo: t.id, paso: 1 }); render(); if (document.querySelectorAll('#vista .det-elegidas p').length !== 2) fallo('habilidades del trasfondo sin explicar'); }
    for (const e of CR.especies) for (const t of ['soldado', 'erudito']) { ctx = 'toques ' + e.nombre; nuevo({ clase: 'guerrero', trasfondo: t }); A.wzSet({ dataset: { k: 'especie', v: e.id } }); WZ().paso = 2; render();
      r[e.id] = [tocarOpciones('especie'), tocarChips('habilidad', 'wzSet', 'habEspecie')];
      if (e.id === 'humano') { WZ().doteHumano = 'habilidoso'; render(); r.habilidoso = tocarChips('habilidoso', 'wzHab', 'habDote'); } }
    ctx = 'toques estilo'; nuevo({ clase: 'guerrero', trasfondo: 'soldado', especie: 'enano', paso: 4 }); render(); r.estilo = tocarOpciones('estilo');
    ctx = 'toques pericia'; nuevo({ clase: 'picaro', trasfondo: 'soldado', especie: 'enano', habClase: ['Sigilo', 'Acrobacias', 'Engaño', 'Percepción'], paso: 4 }); render(); r.pericia = tocarChips('pericia', 'wzPericia', 'pericia');
    E.borradorPJ = null; r.subir = {};
    for (const c of CR.clases) {
      const pj = crear(c.id, 'orco', 'soldado'); if (!pj) continue;
      while (pj.nivel < 20) {
        ctx = `toques subir ${c.nombre} ${pj.nivel + 1}`;
        A.subirNivel({ dataset: { id: pj.id } }); const s = SU(), p = planSubida(pj);
        if (s.ranuras.mejora) s.ranuras.mejora.tipo = 'dote';
        donde = { v: "subir", id: pj.id }; render();
        const n = tocarOpciones('subir');
        if (n) r.subir[c.id + (pj.nivel + 1)] = n;
        // Lo que quiere quitar también se explica
        for (const cb of suCambios(pj)) { const it = cb.items.find(x => !x.no); if (!it) continue; suQ()[cb.k] = [it.v]; render();
          const caja = [...document.querySelectorAll('#vista details.regla')].find(d => d.querySelector(`[data-a="suQuitar"][data-k="${cb.k}"]`));
          if (!caja || !caja.querySelector('.wz-det, .fila')) fallo(`quitar ${cb.k}: no explica ${it.v}`);
          if (cb.k === 'estilo') tocarOpciones('nuevo estilo');
          suQ()[cb.k] = []; }
        E.subidaPJ = null; if (!subir(pj)) break;
      }
    }
    ruta = rutaBuena; navegar = navegarBueno; limpiar(); return { r, errores: [...new Set(errores)].slice(0, 60), total: errores.length };
  }
  // Ninguna tabla del SRD puede faltar en los datos publicados
  async function revisarTablas() {
    ctx = 'tablas';
    const T = await (await fetch('/herramientas/salida/tablas.json')).json(), todo = [...SRD.conjuros.map(s => s.html), ...CR.clases.flatMap(c => [...c.rasgos, ...c.subclase.rasgos].map(r => r.html))].join('');
    let n = 0;
    for (const [k, h] of Object.entries(T)) { n++; const trozo = (h.match(/<tbody>[\s\S]*?<\/tr>/) || h.match(/<strong>[^<]*<\/strong>/) || [''])[0], tit = (h.match(/^<p class="srd-tabla-tit">.*?<\/p>/) || [''])[0];
      if (!trozo || !todo.includes(trozo) || !todo.includes(tit)) fallo('falta la tabla ' + k); }
    return n;
  }

  function limpiar() { E.personajes = E.personajes.filter(p => !/^Prueba /.test(p.nombre)); E.borradorPJ = null; E.subidaPJ = null; guardar(); }

  async function todo(o = {}) {
    errores = []; avisos = []; semilla = o.semilla || 7; probDote = o.probDote ?? 0.3; probCambio = o.probCambio ?? 0.35;
    problemas = new Map(); textoVisto.clear(); maquetaVista.clear(); revisarMaqueta = !!o.maqueta;
    if (o.fichas !== false) { revisarFichas(); await revisarTablas(); }
    history.pushState = () => {}; history.go = () => setTimeout(() => dispatchEvent(new PopStateEvent('popstate')), 0);
    let creados = 0, subidas = 0;
    const clases = CR.clases.map(c => c.id), especies = CR.especies.map(e => e.id), tras = CR.trasfondos.map(t => t.id);
    // 1) Todas las combinaciones clase × especie × trasfondo
    for (const c of clases) for (const e of especies) for (const t of tras) { const pj = crear(c, e, t); if (pj) creados++; }
    limpiar();
    // 2) Todos los linajes, todas las dotes de humano, todas las órdenes e invocaciones de nivel 1
    for (const e of CR.especies.filter(x => x.linaje)) for (const l of e.linaje.opciones) { if (crear(pick(clases), e.id, pick(tras), { linaje: l.id })) creados++; }
    for (const d of CR.dotes.filter(x => x.categoria === 'origen')) for (const t of tras) for (const nHab of [0, 1, 2, 3]) { if (crear(pick(clases), 'humano', t, { doteHumano: d.id, nHab })) creados++; }
    for (const [cid, o] of Object.entries(ORDENES)) for (const [id] of o.ops) for (const eq of ['A', 'B']) { if (crear(cid, pick(especies), pick(tras), { orden: id, equipo: eq })) creados++; }
    for (const inv of CR.invocaciones.filter(i => !invocacionValida(i, 1, [], []))) { if (crear('brujo', pick(especies), pick(tras), { invoc: inv.id })) creados++; }
    for (const d of CR.dotes.filter(x => x.categoria === 'estilo-de-combate')) for (const eq of ['A', 'B', 'C']) { if (crear('guerrero', pick(especies), pick(tras), { estilo: d.id, equipo: eq })) creados++; }
    // Tiradas extremas
    if (crear('mago', 'humano', 'erudito', { tiradas: [18, 18, 18, 18, 18, 18] })) creados++;
    if (crear('barbaro', 'enano', 'soldado', { tiradas: [3, 3, 3, 3, 3, 3] })) creados++;
    limpiar();
    // 3) Subida de nivel 1 → 20: cada clase con varias especies
    const vueltas = o.vueltas || 3;
    for (const c of clases) for (let v = 0; v < vueltas; v++) {
      const pj = crear(c, especies[(v * 4 + clases.indexOf(c)) % especies.length], tras[v % tras.length]); if (!pj) continue; creados++;
      while (pj.nivel < 20) { if (!subir(pj)) break; subidas++; }
    }
    limpiar();
    return { creados, subidas, errores: [...new Set(errores)].slice(0, o.max || 80), total: errores.length, avisos: [...new Set(avisos)].slice(0, 20), textos: [...problemas.values()].slice(0, o.maxTextos || 120), nTextos: problemas.size };
  }
  window.PRUEBAS = { crear, subir, revisarEspecie, todo, toques, revisarTablas, limpiar, revisarFichas, revisarTexto, set maqueta(v) { revisarMaqueta = v; }, reiniciar() { problemas = new Map(); textoVisto.clear(); maquetaVista.clear(); errores = []; }, get errores() { return errores; }, get problemas() { return [...problemas.values()]; } };
})();
