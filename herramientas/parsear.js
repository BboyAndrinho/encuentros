// Convierte las líneas extraídas del PDF del SRD 5.2.1 (español) en datos para la app.
// Se ejecuta en el navegador sobre window.D (resultado de extraer.html).

(function () {
  const EM0 = '\u0001', EM1 = '\u0002', B0 = '\u0003', B1 = '\u0004', PAR = '\u0005';

  function fuente(id) { return (D.fuentes[id] || '').split('+').pop(); }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function plano(l) { return l.seg.map(s => s[1]).join(''); }

  // Une el texto de una línea nueva al acumulado, quitando guiones de partición.
  function unir(acum, nuevo, parrafo) {
    if (!acum) return nuevo.replace(/^\s+/, '');
    if (parrafo) return acum.replace(/\s+$/, '') + PAR + nuevo.replace(/^\s+/, '');
    const m = acum.match(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[-‑]\s*([\u0002\u0004]?)\s*$/);
    if (m) return acum.slice(0, acum.length - m[0].length) + m[1] + m[2] + nuevo.replace(/^\s+/, '');
    return acum.replace(/\s+$/, '') + ' ' + nuevo.replace(/^\s+/, '');
  }

  function aHTML(s) {
    s = esc(s.trim().replace(/\s+/g, ' '));
    s = s.replace(/\u0002(\s*)\u0001/g, '$1').replace(/\u0004(\s*)\u0003/g, '$1');
    s = s.replace(/\u0001/g, '<em>').replace(/\u0002/g, '</em>').replace(/\u0003/g, '<strong>').replace(/\u0004/g, '</strong>');
    return s.split(PAR).map(p => p.trim()).filter(Boolean).join('</p><p>');
  }

  function textoSegs(segs, estilos) {
    return segs.map(([f, t]) => {
      const n = fuente(f);
      const st = estilos(n);
      if (st === 'em') return EM0 + t + EM1;
      if (st === 'b') return B0 + t + B1;
      return t;
    }).join('');
  }

  // Tablas y recuadros que el texto plano desordena (zonas de tablas.js): se saltan sus líneas y se deja
  // un marcador ⟦T:clave⟧ que rematarHTML cambia por la tabla rehecha (salida/tablas.json → window.TABLAS_HTML).
  function marcarZona(obj, pag, l) {
    const z = window.zonaDeLinea && window.zonaDeLinea(pag.p, l);
    if (!z) return false;
    if (z.tipo !== 'quitar') {
      obj.zonas = obj.zonas || {};
      if (!obj.zonas[z.k]) { obj.zonas[z.k] = 1; obj.texto = unir(obj.texto, '⟦T:' + z.k + '⟧', true); if (z.junto) { obj.zonas[z.junto] = 1; obj.texto = unir(obj.texto, '⟦T:' + z.junto + '⟧', true); } obj.prevTabla = true; }
    }
    return true;
  }
  // Línea que acaba en negrita sin punto: la negrita sigue en la línea siguiente (no es un párrafo nuevo)
  function negritaAbierta(l) {
    const segs = l.seg.filter(s => s[1].trim());
    return segs.length > 0 && /Bold/.test(fuente(segs[segs.length - 1][0])) && !/[.:]\s*$/.test(plano(l));
  }
  const LI = '\u0006';
  // Viñetas «•»: cada una, su propio párrafo marcado; la lista termina al volver al margen
  function vineta(obj, l, base, t) {
    if (/^\s*•/.test(t)) {
      obj.enLista = true;
      const segs = l.seg.map(s => [s[0], s[1]]);
      segs[0][1] = segs[0][1].replace(/^\s*•\s*/, '');
      if (!segs[0][1] && segs.length > 1) segs.shift();
      return { segs, nuevo: true, li: true };
    }
    if (obj.enLista && l.x < base[l.c] + 10) { obj.enLista = false; return { nuevo: true }; }
    if (obj.enLista) return { sigue: true };
    return null;
  }
  function rematarHTML(html, avisos, nombre) {
    html = html.replace(/<p>⟦T:(\w+)⟧<\/p>/g, (m, k) => {
      const t = window.TABLAS_HTML && window.TABLAS_HTML[k];
      if (!t) avisos.push(nombre + ': falta la tabla ' + k);
      return t || '';
    });
    html = html.replace(/(?:<p>\u0006[\s\S]*?<\/p>)+/g, m => '<ul>' + m.replace(/<p>\u0006\s*/g, '<li>').replace(/<\/p>/g, '</li>') + '</ul>');
    if (/⟦|\u0006|•/.test(html)) avisos.push(nombre + ': queda un marcador o viñeta sin convertir');
    return html;
  }

  // Columna base (x mínimo) por página y columna para detectar sangrías de párrafo
  function bases(pag, filtro) {
    const b = [9999, 9999];
    for (const l of pag.l) if (filtro(l)) b[l.c] = Math.min(b[l.c], l.x);
    return b;
  }

  // ---------------- Estados ----------------
  function parsearEstados() {
    const estados = [];
    let cur = null, ultimaX = null;
    for (const pag of D.paginas.slice(193, 211)) {
      const base = bases(pag, l => /^Cambria/.test(fuente(l.seg[0][0])) && l.s === 10);
      for (const l of pag.l) {
        const f0 = fuente(l.seg[0][0]);
        const t = plano(l);
        if (/^Documento de referencia/.test(t)) continue;
        if (/^GillSans-SemiBold/.test(f0) && l.s >= 12) {
          if (cur) { estados.push(cur); cur = null; }
          const m = t.match(/^(.+?)\s*\[estado\]/i);
          if (m) cur = { nombre: m[1].trim(), texto: '' };
          continue;
        }
        if (!cur) continue;
        const estilo = n => /BoldItalic/.test(n) ? 'b' : /Bold/.test(n) ? 'b' : /Italic/.test(n) ? 'em' : '';
        const parrafo = l.x > base[l.c] + 4 || /BoldItalic/.test(f0);
        cur.texto = unir(cur.texto, textoSegs(l.seg, estilo), parrafo);
      }
    }
    if (cur) estados.push(cur);
    return estados.map(e => ({ id: slug(e.nombre), nombre: e.nombre, html: '<p>' + aHTML(e.texto) + '</p>' }));
  }

  function slug(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  // ---------------- Monstruos ----------------
  const TAM = ['Diminuto', 'Diminuta', 'Pequeño', 'Pequeña', 'Mediano', 'Mediana', 'Grande', 'Enorme', 'Gargantuesco', 'Gargantuesca'];

  function parsearMonstruos() {
    const lista = [];
    let m = null, estado = null, campo = null, seccion = null, entrada = null;
    const avisos = [];

    function cerrarEntrada() {
      if (entrada && seccion) { seccion.entradas.push({ nombre: entrada.nombre, html: aHTML(entrada.texto) }); }
      entrada = null;
    }
    function cerrar() {
      cerrarEntrada();
      if (m) lista.push(m);
      m = null; seccion = null; campo = null;
    }

    for (const pag of D.paginas.slice(282)) {
      const base = bases(pag, l => /^Optima-Regular/.test(fuente(l.seg[0][0])));
      for (const l of pag.l) {
        const f0 = fuente(l.seg[0][0]);
        const t = plano(l);
        if (/^Documento de referencia/.test(t)) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 15) {
          cerrar();
          m = { nombre: t.trim(), pagina: pag.p, categoria: pag.p >= 376 ? 'animal' : 'monstruo', tipoLinea: '', campos: {}, car: [], secciones: [] };
          estado = 'tipo';
          continue;
        }
        if (!m) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s >= 18) { cerrar(); continue; } // título de grupo
        if (/^Cambria/.test(f0)) { continue; } // texto descriptivo fuera de perfiles

        if (estado === 'tipo') {
          if (/^Optima-Italic/.test(f0) && l.s === 9) { m.tipoLinea = (m.tipoLinea + ' ' + t).trim(); continue; }
          estado = 'cab';
        }
        if (estado === 'cab') {
          if (/^GillSans$/.test(f0) && l.s === 6) continue; // MOD. SALV.
          if (/SC700/.test(f0)) {
            const s = t.replace(/[‐-―−﹣－]/g, '-');
            const re = /(\d+)\s*([+-]\s*\d+)\s*([+-]?\s*\d+)/g; let r;
            while ((r = re.exec(s))) m.car.push({ v: +r[1], mod: parseInt(r[2].replace(/\s/g, '')), salv: parseInt(r[3].replace(/\s/g, '')) });
            continue;
          }
          if (/^GillSans$/.test(f0) && l.s === 12) { estado = 'cuerpo'; }
          else {
            for (const [f, txt] of l.seg) {
              const n = fuente(f);
              const mm = /^Optima-Bold$/.test(n) && txt.match(/^\s*([^:]+):\s*$/);
              if (mm) { campo = mm[1].trim(); m.campos[campo] = ''; }
              else if (campo) m.campos[campo] = unir(m.campos[campo], txt.replace(/[−]/g, '−'));
              else avisos.push(m.nombre + ': texto sin campo: ' + txt);
            }
            continue;
          }
        }
        // cuerpo
        if (/^GillSans$/.test(f0) && l.s === 12) {
          cerrarEntrada();
          seccion = { titulo: t.trim(), intro: '', entradas: [] };
          m.secciones.push(seccion);
          continue;
        }
        if (!seccion) { avisos.push(m.nombre + ': línea sin sección: ' + t); continue; }
        const estilo = n => /BoldItalic/.test(n) ? 'b' : /Bold/.test(n) ? 'b' : /Italic/.test(n) ? 'em' : '';
        if (/^Optima-BoldItalic/.test(f0)) {
          // Nombre partido en dos líneas («… (recarga» + «4–6).»): se une al anterior
          if (entrada && !entrada.texto.trim() && !/\.$/.test(entrada.bruto)) {
            entrada.bruto = (entrada.bruto + ' ' + l.seg[0][1].trim()).replace(/\s+/g, ' ');
            entrada.nombre = entrada.bruto.replace(/\.$/, '');
            entrada.texto = textoSegs(l.seg.slice(1), estilo);
            continue;
          }
          cerrarEntrada();
          entrada = { bruto: l.seg[0][1].trim(), nombre: l.seg[0][1].trim().replace(/\.$/, ''), texto: textoSegs(l.seg.slice(1), estilo) };
          continue;
        }
        if (!entrada) {
          seccion.intro = unir(seccion.intro, textoSegs(l.seg, estilo));
          continue;
        }
        const finFrase = /[.:]\s*[\u0002\u0004]?\s*$/.test(entrada.texto);
        const lista = /^\s*(A voluntad|\d+\s*\/\s*(día|descanso))/i.test(t);
        const parrafo = l.x > base[l.c] + 4 && (finFrase || lista);
        entrada.texto = unir(entrada.texto, textoSegs(l.seg, estilo), parrafo || lista);
      }
    }
    cerrar();

    // Normalizar
    const out = lista.map((x, i) => {
      const c = x.campos;
      const num = (s) => { const r = (s || '').replace(/[−]/g, '-').match(/-?\d+/); return r ? +r[0] : null; };
      const pg = (c['PG'] || '').match(/^\s*(\d+)\s*(?:\(([^)]*)\))?/);
      const vd = (c['VD'] || '').match(/^\s*([\d\/]+)\s*(?:\((.*)\))?/);
      let px = null, bc = null;
      if (vd && vd[2]) {
        const p = vd[2].match(/(\d[\d.\s   ]*)\s*PX/); if (p) px = +p[1].replace(/\D/g, '');
        const b = vd[2].match(/BC\s*([+−-]?\s*\d+)/); if (b) bc = parseInt(b[1].replace(/[−\s]/g, m2 => m2 === '−' ? '-' : ''));
      }
      let tipo = x.tipoLinea, tam = '', ali = '';
      const coma = x.tipoLinea.lastIndexOf(',');
      const antes = coma >= 0 ? x.tipoLinea.slice(0, coma) : x.tipoLinea;
      ali = coma >= 0 ? x.tipoLinea.slice(coma + 1).trim() : '';
      const pal = antes.split(' ');
      const iT = pal.findIndex(w => TAM.includes(w));
      if (iT > 0) { tipo = pal.slice(0, iT).join(' '); tam = pal.slice(iT).join(' '); } else tipo = antes;
      const ini = (c['Iniciativa'] || '').replace(/[−]/g, '-').match(/([+-]?\d+)/);
      const extra = {};
      for (const k of Object.keys(c)) if (!['CA', 'Iniciativa', 'PG', 'VD'].includes(k)) extra[k] = aHTML(c[k]);
      if (x.car.length !== 6) avisos.push(x.nombre + ': características = ' + x.car.length);
      return {
        id: slug(x.nombre), nombre: x.nombre, categoria: x.categoria, pagina: x.pagina,
        tipo, tamano: tam, alineamiento: ali,
        ca: num(c['CA']), caTexto: (c['CA'] || '').trim(),
        ini: ini ? parseInt(ini[1]) : null,
        pg: pg ? +pg[1] : null, pgDados: pg && pg[2] ? pg[2].trim() : '',
        vd: vd ? vd[1] : '', px, bc,
        car: x.car,
        campos: extra,
        secciones: x.secciones.map(s => ({ titulo: s.titulo, intro: s.intro ? aHTML(s.intro) : '', entradas: s.entradas }))
      };
    });
    // ids únicos
    const vistos = {};
    for (const o of out) { if (vistos[o.id]) { o.id += '-' + (++vistos[o.id]); } else vistos[o.id] = 1; }
    return { monstruos: out, avisos };
  }

  // ---------------- Conjuros (págs. 118-193) ----------------
  const ESCUELAS = ['Abjuración', 'Adivinación', 'Conjuración', 'Encantamiento', 'Evocación', 'Ilusionismo', 'Nigromancia', 'Transmutación'];
  const CAMPOS_CONJ = /^\s*(Tiempo de lanzamiento|Alcance|Componentes|Duración):\s*$/;
  function parsearConjuros() {
    const lista = [], avisos = [];
    let cur = null, fase = null, campo = null, prevSangria = false;
    const estilo = n => /BoldItalic/.test(n) ? 'b' : /Bold/.test(n) ? 'b' : /Italic/.test(n) ? 'em' : '';
    for (const pag of D.paginas.slice(117, 193)) {
      const base = bases(pag, l => /^Cambria$/.test(fuente(l.seg[0][0])) && l.s === 10);
      for (const l of pag.l) {
        const f0 = fuente(l.seg[0][0]);
        const t = plano(l);
        if (/^Documento de referencia/.test(t)) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s >= 18) continue; // título de capítulo
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 12) {
          if (cur) lista.push(cur);
          cur = { nombre: t.trim(), tipo: '', campos: {}, texto: '' };
          fase = 'tipo'; campo = null; prevSangria = false;
          continue;
        }
        if (!cur) continue;
        if (fase === 'cuerpo' && marcarZona(cur, pag, l)) continue;
        if (fase === 'tipo' && /^Cambria-Italic$/.test(f0)) { cur.tipo = (cur.tipo + ' ' + t).trim(); continue; }
        const esCampo = CAMPOS_CONJ.test(l.seg[0][1]);
        if ((fase === 'tipo' || fase === 'campos') && (esCampo || (fase === 'campos' && /^GillSans$/.test(f0) && l.s === 9.5))) {
          fase = 'campos';
          for (const [fid, txt] of l.seg) {
            const mm = /SemiBold|Bold/.test(fuente(fid)) && txt.match(CAMPOS_CONJ);
            if (mm) { campo = mm[1].trim(); cur.campos[campo] = ''; }
            else if (campo) cur.campos[campo] = unir(cur.campos[campo], txt);
          }
          continue;
        }
        fase = 'cuerpo';
        // Tablas y perfiles incrustados: cada línea, su propio párrafo
        const esTabla = /^GillSans/.test(f0) || /SC700/.test(f0);
        const tituloTabla = /^GillSans-SemiBold$/.test(f0) && (l.s === 10.5 || l.s === 15);
        const vi = (/^Cambria/.test(f0) || /^\s*•/.test(t)) ? vineta(cur, l, base, t) : null;
        let seg = textoSegs((vi && vi.segs) || l.seg, estilo);
        if (vi && vi.li) seg = LI + seg;
        if (tituloTabla || (/^GillSans$/.test(f0) && l.s === 12)) seg = B0 + t + B1; // títulos y «Acciones» de los perfiles
        // Párrafo nuevo: línea en negrita, tabla, o primera línea con sangría tras una frase terminada.
        // (Las listas con sangría francesa tienen todas sus líneas sangradas: esas no cortan.)
        const sangria = l.x > base[l.c] + 4 && /^Cambria/.test(f0);
        const finFrase = /[.:)»”]\s*[\u0002\u0004]?\s*$/.test(cur.texto);
        const sigueNegrita = cur.negAbierta && /Bold/.test(f0); // título en negrita partido en dos líneas
        const parrafo = vi && (vi.nuevo || vi.sigue) ? !!vi.nuevo
          : !sigueNegrita && (esTabla || cur.prevTabla || (/Bold/.test(f0) && (finFrase || !/^Cambria-Bold$/.test(f0))) || /^Optima-BoldItalic/.test(f0) || (sangria && !prevSangria && finFrase));
        prevSangria = sangria;
        cur.prevTabla = esTabla && !(/^GillSans$/.test(f0) && l.s === 12);
        cur.negAbierta = negritaAbierta(l);
        cur.texto = unir(cur.texto, seg, parrafo);
      }
    }
    if (cur) lista.push(cur);
    const out = lista.map(c => {
      let nivel = null, escuela = '', clases = [];
      const m1 = c.tipo.match(/^Truco de ([^(]+)\(([^)]*)\)/i);
      const m2 = c.tipo.match(/^(\S+) de nivel (\d+)\s*\(([^)]*)\)/i);
      if (m1) { nivel = 0; escuela = m1[1].trim(); clases = m1[2].split(',').map(s => s.trim()); }
      else if (m2) { nivel = +m2[2]; escuela = m2[1].trim(); clases = m2[3].split(',').map(s => s.trim()); }
      else avisos.push('Tipo no reconocido: ' + c.nombre + ' → ' + c.tipo);
      escuela = escuela.charAt(0).toUpperCase() + escuela.slice(1);
      if (!ESCUELAS.includes(escuela)) avisos.push('Escuela rara: ' + c.nombre + ' → ' + escuela);
      const k = c.campos;
      const limpio = s => (s || '').replace(/[\u0001-\u0005]/g, '').replace(/\s+/g, ' ').trim();
      for (const req of ['Tiempo de lanzamiento', 'Alcance', 'Componentes', 'Duración']) if (!k[req]) avisos.push(c.nombre + ': falta ' + req);
      return {
        id: slug(c.nombre), nombre: c.nombre, nivel, escuela, clases, tipo: c.tipo,
        tiempo: limpio(k['Tiempo de lanzamiento']), alcance: limpio(k['Alcance']),
        componentes: limpio(k['Componentes']), duracion: limpio(k['Duración']),
        concentracion: /concentraci/i.test(k['Duración'] || ''), ritual: /ritual/i.test(k['Tiempo de lanzamiento'] || ''),
        html: rematarHTML('<p>' + aHTML(c.texto) + '</p>', avisos, c.nombre)
      };
    });
    return { conjuros: out, avisos };
  }

  // ---------------- Clases (págs. 32-88): atributos básicos, rasgos por nivel y subclase ----------------
  const NUMEROS = { una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 };
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function parsearClases() {
    const clases = [], avisos = [];
    let cl = null, seccion = null, rasgo = null, tabla = null, campo = null, pendiente = '', prevSangria = false;
    const estilo = n => /BoldItalic/.test(n) ? 'b' : /Bold/.test(n) ? 'b' : /Italic/.test(n) ? 'em' : '';
    const cerrarRasgo = () => { if (rasgo && cl) (seccion === 'subclase' ? cl.subclase.rasgos : cl.rasgos).push({ nivel: rasgo.nivel, nombre: rasgo.nombre, html: rematarHTML('<p>' + aHTML(rasgo.texto) + '</p>', avisos, cl.nombre + ' / ' + rasgo.nombre) }); rasgo = null; };
    for (const pag of D.paginas.slice(31, 88)) {
      const base = bases(pag, l => /^Cambria$/.test(fuente(l.seg[0][0])) && l.s === 10);
      for (const l of pag.l) {
        const f0 = fuente(l.seg[0][0]); const t = plano(l).trim();
        if (/^Documento de referencia/.test(t)) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s >= 26) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 18) { cerrarRasgo(); cl = { id: slug(t), nombre: t, atributos: [], rasgos: [], subclase: { nombre: '', rasgos: [] } }; clases.push(cl); seccion = null; tabla = null; continue; }
        if (!cl) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 14) {
          cerrarRasgo(); tabla = null;
          if (/^Convertirse en/.test(t)) seccion = 'convertirse';
          else if (/^Rasgos de clase de/.test(t)) seccion = 'rasgos';
          else if (/^Subclase de/.test(t)) { seccion = 'subclase'; cl.subclase.nombre = t.replace(/^Subclase de [^:]+:\s*/, ''); }
          else if (seccion === 'subclase' && !/^Lista|^Opciones/.test(t) && cl.subclase.rasgos.length === 0 && !rasgo) cl.subclase.nombre = (cl.subclase.nombre + ' ' + t).trim();
          else seccion = 'otra';
          continue;
        }
        if (/^Atributos básicos de/.test(t)) { tabla = true; campo = null; pendiente = ''; continue; }
        if (tabla) {
          // Fin de la tabla: título, cuerpo de texto o tabla de espacios
          if (/Cambria/.test(f0) || l.s >= 10.5 || /Espacios de conjuro|Rasgos de|^Bonificador/.test(t)) tabla = null;
          else {
            for (const [fid, txt] of l.seg) {
              const etiqueta = /SemiBold/.test(fuente(fid));
              if (etiqueta && /^(Característica|Dado de puntos|Competencias|Entrenamiento con|Equipo inicial)/.test(txt.trim())) {
                campo = { etiqueta: txt.trim(), valor: pendiente }; pendiente = ''; cl.atributos.push(campo);
              } else if (etiqueta && campo) campo.etiqueta += ' ' + txt.trim();
              else if (campo) campo.valor = unir(campo.valor, txt);
              else pendiente = unir(pendiente, txt);
            }
            continue;
          }
        }
        if (seccion !== 'rasgos' && seccion !== 'subclase') continue;
        const m = t.match(/^Nivel (\d+): (.+)$/);
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 12 && m) { cerrarRasgo(); rasgo = { nivel: +m[1], nombre: m[2].trim(), texto: '' }; prevSangria = false; continue; }
        if (!rasgo) continue;
        if (marcarZona(rasgo, pag, l)) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 12 && !rasgo.texto) { rasgo.nombre += ' ' + t; continue; } // título en dos líneas
        if (/^GillSans-SemiBold$/.test(f0) && l.s >= 12) { cerrarRasgo(); continue; }
        const esTabla = /^GillSans/.test(f0);
        const sangria = l.x > base[l.c] + 4 && /^Cambria/.test(f0);
        const finFrase = /[.:)»”]\s*[\u0002\u0004]?\s*$/.test(rasgo.texto);
        const sigueNegrita = rasgo.negAbierta && /Bold/.test(f0);
        const vi = (/^Cambria/.test(f0) || /^\s*•/.test(t)) ? vineta(rasgo, l, base, t) : null;
        const parrafo = vi && (vi.nuevo || vi.sigue) ? !!vi.nuevo
          : !sigueNegrita && (esTabla || rasgo.prevTabla || (/Bold/.test(f0) && (finFrase || !/^Cambria-Bold$/.test(f0))) || (sangria && !prevSangria && finFrase));
        prevSangria = sangria;
        rasgo.prevTabla = false;
        rasgo.negAbierta = negritaAbierta(l);
        rasgo.texto = unir(rasgo.texto, (vi && vi.li ? LI : '') + textoSegs((vi && vi.segs) || l.seg, estilo), parrafo);
      }
    }
    cerrarRasgo();
    // Normalizar los atributos básicos
    const limpio = s => (s || '').replace(/[\u0001-\u0005]/g, '').replace(/\s+/g, ' ').trim();
    const out = clases.map(c => {
      const a = {}; for (const { etiqueta, valor } of c.atributos) {
        const e = norm(etiqueta); const v = limpio(valor);
        if (/principal/.test(e)) a.caracteristica = v;
        else if (/golpe/.test(e)) a.dado = (v.match(/1d\d+/) || [''])[0];
        else if (/salvacion/.test(e)) a.salvaciones = v;
        else if (/habilidades/.test(e)) a.habilidadesTexto = v;
        else if (/armas/.test(e)) a.armas = v;
        else if (/herramientas/.test(e)) a.herramientas = v;
        else if (/armaduras/.test(e)) a.armaduras = v;
        else if (/equipo/.test(e)) a.equipo = v;
        else avisos.push(c.nombre + ': atributo raro «' + etiqueta + '»');
      }
      const h = (a.habilidadesTexto || '').match(/Elige (\w+)(?: cualesquiera)?:?\s*(.*)$/i);
      if (h) {
        a.habilidades = { n: NUMEROS[h[1].toLowerCase()] || +h[1] || 0 };
        if (/cualesquiera/i.test(a.habilidadesTexto)) a.habilidades.cualquiera = true;
        else a.habilidades.opciones = h[2].replace(/\.$/, '').split(/,\s*|\s+o\s+/).map(s => s.trim()).filter(Boolean);
      } else avisos.push(c.nombre + ': habilidades sin leer: ' + a.habilidadesTexto);
      // Opciones de equipo: (A) …; (B) …, o (C) …  (el guerrero tiene tres)
      const ops = [...(a.equipo || '').matchAll(/\(([A-C])\)\s*(.*?)(?=\s*[;,]?\s*(?:o\s*)?\([A-C]\)|$)/g)];
      if (ops.length) a.equipoOpciones = Object.fromEntries(ops.map(o => [o[1], o[2].trim().replace(/[;,]$/, '')]));
      if (a.armas) a.armas = a.armas.replace(/^Amas\b/, 'Armas'); // errata del SRD
      for (const k of ['caracteristica', 'dado', 'salvaciones', 'habilidades', 'armas', 'armaduras', 'equipo']) if (!a[k]) avisos.push(c.nombre + ': falta ' + k);
      return { id: c.id, nombre: c.nombre, ...a, rasgos: c.rasgos, subclase: c.subclase };
    });
    return { clases: out, avisos };
  }
  window.parsearClases = parsearClases;

  // ---------------- Trasfondos (pág. 89-90) ----------------
  const CAR_CODIGO = { fuerza: 'fue', destreza: 'des', constitucion: 'con', inteligencia: 'int', sabiduria: 'sab', carisma: 'car' };
  function parsearTrasfondos() {
    const lista = [], avisos = [];
    let cur = null, campo = null, activo = false;
    for (const pag of D.paginas.slice(88, 90)) {
      for (const l of pag.l) {
        const f0 = fuente(l.seg[0][0]); const t = plano(l).trim();
        if (/^Documento de referencia/.test(t)) continue;
        if (/^Descripciones de trasfondos/.test(t)) { activo = true; continue; }
        if (!activo) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s >= 14) { activo = false; continue; } // empieza «Especies»
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 12) { cur = { nombre: t, campos: {} }; lista.push(cur); campo = null; continue; }
        if (!cur) continue;
        for (const [fid, txt] of l.seg) {
          const mm = /SemiBold/.test(fuente(fid)) && txt.match(/^\s*([^:]+):\s*$/);
          if (mm) { campo = mm[1].trim(); cur.campos[campo] = ''; }
          else if (campo) cur.campos[campo] = unir(cur.campos[campo], txt);
        }
      }
    }
    const limpio = s => (s || '').replace(/\s+/g, ' ').trim();
    const out = lista.map(b => {
      const c = Object.fromEntries(Object.entries(b.campos).map(([k, v]) => [k, limpio(v)]));
      const cars = (c['Puntuaciones de característica'] || '').split(/,\s*/).map(x => CAR_CODIGO[norm(x).trim()]).filter(Boolean);
      const dote = (c['Dote'] || '').replace(/\s*\(consulta el capítulo[^)]*\)\s*/, '').trim();
      const habilidades = (c['Competencias en habilidades'] || '').split(/\s+(?:y|e)\s+|,\s*/).map(s => s.trim()).filter(Boolean);
      const ops = [...(c['Equipo'] || '').matchAll(/\(([A-C])\)\s*(.*?)(?=\s*[;,]?\s*(?:o\s*)?\([A-C]\)|$)/g)];
      if (cars.length !== 3) avisos.push(b.nombre + ': características ' + c['Puntuaciones de característica']);
      if (habilidades.length !== 2) avisos.push(b.nombre + ': habilidades ' + c['Competencias en habilidades']);
      return {
        id: slug(b.nombre), nombre: b.nombre, caracteristicas: cars, dote,
        doteId: slug(dote.replace(/\s*\(.*\)$/, '')), doteNota: (dote.match(/\(([^)]*)\)$/) || [])[1] || '',
        habilidades, herramienta: c['Competencia con herramientas'] || '',
        equipo: c['Equipo'] || '', equipoOpciones: Object.fromEntries(ops.map(o => [o[1], o[2].trim().replace(/[;,]$/, '')]))
      };
    });
    return { trasfondos: out, avisos };
  }
  window.parsearTrasfondos = parsearTrasfondos;

  // ---------------- Especies (pág. 90-93) ----------------
  // Las tablas de linajes vienen mezcladas en columnas en el PDF; se copian a mano (pág. 90, 91 y 93).
  const TABLAS_ESPECIE = {
    draconido: { rasgo: 'Linaje dracónico', titulo: 'Ancestros dracónicos', opciones: [
      ['Azul', 'relámpago'], ['Blanco', 'frío'], ['Bronce', 'relámpago'], ['Cobre', 'ácido'], ['Negro', 'ácido'],
      ['Oro', 'fuego'], ['Oropel', 'fuego'], ['Plata', 'frío'], ['Rojo', 'fuego'], ['Verde', 'veneno']
    ].map(([nombre, dano]) => ({ id: slug(nombre), nombre, dano })) },
    elfo: { rasgo: 'Linaje élfico', titulo: 'Linajes élficos', aptitud: true, opciones: [
      { id: 'alto-elfo', nombre: 'Alto elfo', nivel1: 'Conoces el truco <em>prestidigitación</em>. Tras finalizar un descanso largo, puedes sustituir ese truco por otro truco diferente de la lista de conjuros de mago.', trucos: ['prestidigitacion'], nivel3: 'Detectar magia', nivel5: 'Paso brumoso' },
      { id: 'drow', nombre: 'Drow', nivel1: 'El alcance de tu visión en la oscuridad aumenta a 36 m. También conoces el truco <em>luces danzantes</em>.', trucos: ['luces-danzantes'], vision: 36, nivel3: 'Fuego feérico', nivel5: 'Oscuridad' },
      { id: 'elfo-de-los-bosques', nombre: 'Elfo de los bosques', nivel1: 'Tu velocidad aumenta a 10,5 m. También conoces el truco <em>saber druídico</em>.', trucos: ['saber-druidico'], velocidad: 10.5, nivel3: 'Zancada prodigiosa', nivel5: 'Pasar sin rastro' }
    ] },
    gnomo: { rasgo: 'Linaje gnomo', aptitud: true, opciones: [
      { id: 'gnomo-de-las-rocas', nombre: 'Gnomo de las rocas', trucos: ['prestidigitacion', 'reparar'] },
      { id: 'gnomo-de-los-bosques', nombre: 'Gnomo de los bosques', trucos: ['ilusion-menor'], conjuros: ['hablar-con-los-animales'] }
    ] },
    goliat: { rasgo: 'Linaje gigante', opciones: [
      'Abrasión del fuego (gigante de fuego)', 'Caída de las colinas (gigante de las colinas)', 'Excursión de las nubes (gigante de las nubes)',
      'Frío de la escarcha (gigante de escarcha)', 'Resistencia de la piedra (gigante de piedra)', 'Trueno de la tormenta (gigante de las tormentas)'
    ].map(nombre => ({ id: slug(nombre.replace(/\s*\(.*/, '')), nombre })) },
    tiefling: { rasgo: 'Legado infernal', titulo: 'Legados infernales', aptitud: true, opciones: [
      { id: 'abisal', nombre: 'Abisal', nivel1: 'Tienes resistencia al daño de veneno. También conoces el truco <em>rociada venenosa</em>.', resistencia: 'veneno', trucos: ['rociada-venenosa'], nivel3: 'Rayo nauseabundo', nivel5: 'Inmovilizar persona' },
      { id: 'ctonico', nombre: 'Ctónico', nivel1: 'Tienes resistencia al daño necrótico. También conoces el truco <em>toque helado</em>.', resistencia: 'necrótico', trucos: ['toque-helado'], nivel3: 'Falsa vida', nivel5: 'Rayo debilitador' },
      { id: 'infernal', nombre: 'Infernal', nivel1: 'Tienes resistencia al daño de fuego. También conoces el truco <em>descarga de fuego</em>.', resistencia: 'fuego', trucos: ['descarga-de-fuego'], nivel3: 'Reprensión infernal', nivel5: 'Oscuridad' }
    ] }
  };
  function parsearEspecies() {
    const lista = [], avisos = [];
    let cur = null, campo = null, rasgo = null, activo = false, prev = { x: 0, c: -1, t: '' };
    const estilo = n => /Bold/.test(n) ? 'b' : /Italic/.test(n) ? 'em' : '';
    for (const pag of D.paginas.slice(89, 93)) {
      for (const l of pag.l) {
        const f0 = fuente(l.seg[0][0]); const t = plano(l).trim();
        if (/^Documento de referencia/.test(t)) continue;
        if (/^Descripciones de las especies/.test(t)) { activo = true; continue; }
        if (!activo) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s >= 14) { activo = false; continue; }
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 12) { cur = { nombre: t, campos: {}, rasgos: [] }; lista.push(cur); campo = rasgo = null; continue; }
        if (!cur || l.s < 10 || l.s > 10) continue; // tablas (9,3 / 9,5 / 10,5)
        if (/^GillSans/.test(f0)) { // Tipo de criatura / Tamaño / Velocidad
          for (const [fid, txt] of l.seg) {
            const mm = /SemiBold/.test(fuente(fid)) && txt.match(/^\s*([^:]+):\s*$/);
            if (mm) { campo = mm[1].trim(); cur.campos[campo] = ''; }
            else if (campo) cur.campos[campo] = unir(cur.campos[campo], txt);
          }
          continue;
        }
        if (/^Como [^,]+, tienes/.test(t) && !rasgo) continue;
        if (/^ciales:$/.test(t) && !rasgo) continue;
        if (/BoldItalic/.test(f0)) {
          rasgo = { nombre: l.seg[0][1].trim().replace(/\.$/, ''), texto: '' }; cur.rasgos.push(rasgo);
          rasgo.texto = unir('', textoSegs(l.seg.slice(1), estilo));
          prev = { x: l.x, c: l.c, t };
          continue;
        }
        if (!rasgo) continue;
        // Párrafo nuevo: sangría respecto a la línea anterior, o una opción en negrita (salvo nombre partido en 2 líneas)
        const negrita = /Bold/.test(f0);
        const parrafo = (negrita && !/[-‑]\s*$/.test(prev.t)) || (!prev.negrita && prev.c === l.c && l.x > prev.x + 4);
        rasgo.texto = unir(rasgo.texto, textoSegs(l.seg, estilo), parrafo);
        prev = { x: l.x, c: l.c, t, negrita };
      }
    }
    const limpio = s => (s || '').replace(/\s+/g, ' ').trim();
    const out = lista.map(e => {
      const c = Object.fromEntries(Object.entries(e.campos).map(([k, v]) => [k, limpio(v)]));
      const id = slug(e.nombre);
      const tam = c['Tamaño'] || '';
      const tamanos = ['Pequeño', 'Mediano'].filter(x => new RegExp('\\b' + x + '\\b').test(tam));
      const vel = parseFloat(((c['Velocidad'] || '').match(/[\d,]+/) || ['0'])[0].replace(',', '.'));
      const rasgos = e.rasgos.map(r => ({ nombre: r.nombre, html: '<p>' + aHTML(r.texto) + '</p>' }));
      const vis = rasgos.find(r => r.nombre === 'Visión en la oscuridad');
      const vision = vis ? parseFloat((vis.html.match(/hasta ([\d,]+) m/) || [0, '0'])[1].replace(',', '.')) : 0;
      if (!tamanos.length) avisos.push(e.nombre + ': tamaño ' + tam);
      if (!vel) avisos.push(e.nombre + ': velocidad ' + c['Velocidad']);
      if (!rasgos.length) avisos.push(e.nombre + ': sin rasgos');
      const tabla = TABLAS_ESPECIE[id];
      if (tabla && !rasgos.some(r => r.nombre === tabla.rasgo)) avisos.push(e.nombre + ': no encuentro el rasgo ' + tabla.rasgo);
      return { id, nombre: e.nombre, tipo: c['Tipo de criatura'] || '', tamanoTexto: tam, tamanos, velocidad: vel, vision, rasgos, linaje: tabla || null };
    });
    return { especies: out, avisos };
  }
  window.parsearEspecies = parsearEspecies;

  // ---------------- Dotes (pág. 94 en adelante, hasta el siguiente capítulo) ----------------
  function parsearDotes() {
    const lista = [], avisos = [];
    let cur = null, seccion = '', activo = false, prev = { x: 0, c: -1 };
    const estilo = n => /Bold/.test(n) ? 'b' : /Italic/.test(n) ? 'em' : '';
    for (const pag of D.paginas.slice(93, 100)) {
      for (const l of pag.l) {
        const f0 = fuente(l.seg[0][0]); const t = plano(l).trim();
        if (/^Documento de referencia/.test(t)) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s >= 20) { if (activo) { activo = false; break; } continue; }
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 14) { if (/^Dotes /.test(t)) { activo = true; seccion = t.replace(/^Dotes\s*/, ''); } else activo = false; cur = null; continue; }
        if (!activo) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 12) { cur = { nombre: t, seccion, cabecera: '', texto: '', enCabecera: true }; lista.push(cur); continue; }
        if (!cur || l.s !== 10) continue;
        if (cur.enCabecera && /^Cambria-Italic$/.test(f0)) { cur.cabecera = unir(cur.cabecera, t); prev = { x: l.x, c: l.c }; continue; }
        cur.enCabecera = false;
        if (/^Obtienes los siguientes beneficios:?$/.test(t)) { prev = { x: l.x, c: l.c }; continue; }
        const parrafo = /Bold/.test(f0) || (prev.c === l.c && l.x > prev.x + 4);
        cur.texto = unir(cur.texto, textoSegs(l.seg, estilo), parrafo);
        prev = { x: l.x, c: l.c };
      }
    }
    const out = lista.map(d => {
      const cab = d.cabecera.replace(/\s+/g, ' ').trim();
      const req = (cab.match(/\(requisitos?:\s*(.*)\)\s*$/) || [])[1] || '';
      const nivelMin = parseInt((req.match(/nivel (\d+)/) || [])[1]) || 0;
      if (!cab) avisos.push(d.nombre + ': sin categoría');
      return {
        id: slug(d.nombre), nombre: d.nombre, categoria: slug(d.seccion).replace(/^de-/, ''), categoriaTexto: cab.replace(/\s*\(.*$/, ''),
        requisitos: req, nivelMin, repetible: /Repetible\./.test(d.texto), html: '<p>' + aHTML(d.texto) + '</p>'
      };
    });
    return { dotes: out, avisos };
  }
  window.parsearDotes = parsearDotes;

  // ---------------- Herramientas (pág. 101-102) ----------------
  function parsearHerramientas() {
    const lista = [], avisos = [];
    let cat = null, cur = null, campo = null;
    for (const pag of D.paginas.slice(100, 102)) {
      for (const l of pag.l) {
        const f0 = fuente(l.seg[0][0]); const t = plano(l).trim();
        if (/^Documento de referencia/.test(t)) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s >= 18 && /^Equipo de aventureros/.test(t)) { cat = null; break; }
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 14) { cat = /artesano/i.test(t) ? 'artesano' : /^Otras herramientas/.test(t) ? 'otra' : null; cur = null; continue; }
        if (!cat) continue;
        if (/^GillSans-SemiBold$/.test(f0) && l.s === 12) {
          if (/^\(\d+ po\)$/.test(t) && cur) { cur.titulo += ' ' + t; continue; } // título partido en 2 líneas
          cur = { titulo: t, cat, campos: {} }; lista.push(cur); campo = null; continue;
        }
        if (!cur || l.s > 10) continue;
        for (const [fid, txt] of l.seg) {
          const mm = txt.match(/^\s*(Característica|Peso|Utilizar|Crear|Variantes):\s*(.*)$/);
          if (mm) { campo = mm[1]; cur.campos[campo] = mm[2]; }
          else if (campo) cur.campos[campo] = unir(cur.campos[campo], txt);
        }
        // «Característica: X Peso: Y» viene en la misma línea
        const c = cur.campos['Característica']; if (c && /Peso:/.test(c)) { const [a, b] = c.split(/\s*Peso:\s*/); cur.campos['Característica'] = a; cur.campos['Peso'] = b; }
      }
    }
    const out = [];
    for (const h of lista) {
      const m = h.titulo.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
      const nombre = m ? m[1] : h.titulo, precio = m ? m[2] : '';
      const car = CAR_CODIGO[norm((h.campos['Característica'] || '').trim())] || '';
      if (!car) avisos.push(nombre + ': característica ' + h.campos['Característica']);
      const base = { categoria: h.cat, car, utilizar: (h.campos['Utilizar'] || '').replace(/\s+/g, ' ').trim() };
      const variantes = (h.campos['Variantes'] || '').replace(/\s+/g, ' ').trim();
      if (variantes) {
        // Instrumento musical / Juego: cada variante es una herramienta distinta
        const grupo = /^Instrumento/.test(nombre) ? 'Instrumento musical' : 'Juego';
        for (const v of variantes.split(/,\s*(?![^()]*\))/)) {
          const vm = v.trim().match(/^(.*?)\s*\(([^)]*)\)$/); const vn = vm ? vm[1] : v.trim();
          out.push({ id: slug(grupo + ' ' + vn), nombre: `${grupo}: ${vn}`, grupo, precio: vm ? vm[2].split(',')[0].trim() : '', ...base });
        }
      } else out.push({ id: slug(nombre), nombre, precio, ...base });
    }
    return { herramientas: out, avisos };
  }
  window.parsearHerramientas = parsearHerramientas;

  // ---------------- Tablas numéricas de las clases (trucos, preparados, invocaciones, maestrías, monje) ----------------
  function parsearTablasClase() {
    const PAG = { barbaro: 32, bardo: 35, brujo: 40, clerigo: 47, druida: 52, explorador: 58, guerrero: 62, hechicero: 65, mago: 71, monje: 77, paladin: 81, picaro: 86 };
    const avisos = [], out = {};
    const filasDe = n => { const f = []; for (const pg of [n - 1, n]) for (const l of D.paginas[pg].l) { if (l.s >= 10) continue; const t = plano(l).trim(); if (/^[\d—+\-dm,\s]+$/.test(t) && t.split(/\s+/).length >= 2 && !/^\d+ \+\d/.test(t)) f.push(t.split(/\s+/)); } return f.slice(0, 20); };
    const numero = x => x === '—' ? 0 : parseFloat(String(x).replace(',', '.'));
    const col = (f, i) => f.map(r => numero(r[i]));
    // Columnas según la cabecera de cada tabla (SRD 5.2.1)
    const COLS = { bardo: { trucos: 0, preparados: 1 }, clerigo: { trucos: 0, preparados: 1 }, druida: { trucos: 0, preparados: 1 }, hechicero: { trucos: 0, preparados: 1 }, mago: { trucos: 0, preparados: 1 },
      brujo: { invocaciones: 0, trucos: 1, preparados: 2 }, explorador: { preparados: 1 }, paladin: { preparados: 1 }, guerrero: { maestria: 1 } };
    for (const [c, cols] of Object.entries(COLS)) {
      const f = filasDe(PAG[c]); if (f.length !== 20) avisos.push(c + ': ' + f.length + ' filas');
      out[c] = Object.fromEntries(Object.entries(cols).map(([k, i]) => [k, col(f, i)]));
    }
    // Monje: «1d6 2 +3 m» (artes marciales, puntos, movimiento); nivel 1 «1d6 — —»
    const fm = filasDe(PAG.monje); out.monje = { movimiento: fm.map(r => r.length >= 4 ? numero(r[2].replace('+', '')) : 0) };
    // Bárbaro: la maestría va dentro de la tabla de rasgos: tríos «furias +daño maestría»
    const tb = D.paginas[PAG.barbaro - 1].l.map(plano).join(' ').match(/Maestría\s*N\.º de.*?armas\s+([\d+\s]+)/);
    const trios = tb ? tb[1].trim().split(/\s+/) : [];
    out.barbaro = { maestria: Array.from({ length: 20 }, (_, i) => +trios[i * 3 + 2]) };
    if (out.barbaro.maestria.some(x => !x)) avisos.push('bárbaro: maestría ' + trios.length);
    out.paladin.maestria = Array(20).fill(2); out.explorador.maestria = Array(20).fill(2); out.picaro = { maestria: Array(20).fill(2) };
    return { tablas: out, avisos };
  }
  window.parsearTablasClase = parsearTablasClase;

  // ---------------- Invocaciones sobrenaturales (pág. 42-44) ----------------
  function parsearInvocaciones() {
    const lista = [], avisos = [];
    let cur = null, activo = false, enReq = false;
    const estilo = n => /Bold/.test(n) ? 'b' : /Italic/.test(n) ? 'em' : '';
    for (const pag of D.paginas.slice(41, 44)) {
      for (const l of pag.l) {
        const f0 = fuente(l.seg[0][0]); const t = plano(l).trim();
        if (/^Documento de referencia/.test(t)) continue;
        if (/^Opciones de invocación/.test(t)) { activo = true; continue; }
        if (!activo) continue;
        if (l.s >= 14) { if (/^sobrenatural$/.test(t)) continue; activo = false; break; }
        if (l.s === 12) { cur = { nombre: t, req: '', texto: '' }; lista.push(cur); enReq = false; continue; }
        if (!cur || l.s !== 10) continue;
        if (/Italic/.test(f0) && !/Bold/.test(f0) && (/^Requisitos?:/.test(t) || enReq) && !cur.texto) { cur.req = unir(cur.req, t); enReq = true; continue; }
        enReq = false;
        cur.texto = unir(cur.texto, textoSegs(l.seg, estilo), /BoldItalic/.test(f0));
      }
    }
    const out = lista.map(x => {
      const req = x.req.replace(/^Requisitos?:\s*/, '').replace(/\.$/, '');
      const inv = (req.match(/invocación ([^,]+)$/) || req.match(/invocación ([^,]+),/) || [])[1];
      return { id: slug(x.nombre), nombre: x.nombre, requisitos: req, nivelMin: +((req.match(/nivel (\d+)/) || [])[1] || 0),
        requiereInvocacion: inv ? slug(inv.trim()) : null, requiereTruco: /truco de brujo que cause daño/.test(req) ? (/tirada de ataque/.test(req) ? 'ataque' : 'dano') : null,
        repetible: /más de una vez/.test(x.texto), html: '<p>' + aHTML(x.texto) + '</p>' };
    });
    if (out.length < 20) avisos.push('solo ' + out.length + ' invocaciones');
    return { invocaciones: out, avisos };
  }
  window.parsearInvocaciones = parsearInvocaciones;

  // ---------------- Armas y propiedades de maestría (pág. 98-99) ----------------
  function parsearArmas() {
    const avisos = [], armas = [];
    const MAE = ['Debilitar', 'Derribar', 'Empujar', 'Hender', 'Mellar', 'Molestar', 'Ralentizar', 'Rozar'];
    let cat = null;
    const ls = D.paginas[98].l.map(plano).map(s => s.trim());
    const maestrias = [];
    for (const t of ls) {
      const h = t.match(/^Armas (cuerpo a cuerpo|a distancia) (sencillas|marciales)$/);
      if (h) { cat = { tipo: h[1] === 'cuerpo a cuerpo' ? 'cac' : 'distancia', categoria: h[2] === 'sencillas' ? 'sencilla' : 'marcial' }; continue; }
      const m = cat && t.match(/^([A-ZÁÉÍÓÚÑ][a-záéíóúñü ]+?) (\d+d\d+|\d+) (contundente|cortante|perforante)\s*(.*)$/);
      if (m) { armas.push({ nombre: m[1], dano: m[2] + ' ' + m[3], propiedades: m[4], ...cat }); continue; }
      for (const x of t.matchAll(new RegExp(`\\b(${MAE.join('|')})\\b(?= [\\d,]+ (?:kg|g)|\\s*$| —)`, 'g'))) maestrias.push(x[1]);
    }
    if (maestrias.length !== armas.length) avisos.push(`armas ${armas.length} / maestrías ${maestrias.length}`);
    armas.forEach((a, i) => { a.maestria = maestrias[i]; a.id = slug(a.nombre); a.propiedades = a.propiedades.replace(/\s+/g, ' ').trim(); });
    // Propiedades de maestría: encabezados de tamaño 12 en la pág. 98
    const props = []; let cur = null, en = false;
    for (const l of D.paginas[97].l) {
      const t = plano(l).trim();
      if (l.s === 12 && MAE.includes(t)) { cur = { id: slug(t), nombre: t, texto: '' }; props.push(cur); en = true; continue; }
      if (l.s >= 11) { en = false; continue; }
      if (en && cur && l.s === 10) cur.texto = unir(cur.texto, t);
    }
    return { armas, maestrias: props.map(p => ({ id: p.id, nombre: p.nombre, texto: p.texto.replace(/\s+/g, ' ').trim() })), avisos };
  }
  window.parsearArmas = parsearArmas;

  // ---------------- Opciones de metamagia del hechicero (pág. 67-68) ----------------
  function parsearMetamagia() {
    const lista = []; let cur = null, activo = false;
    const estilo = n => /Bold/.test(n) ? 'b' : /Italic/.test(n) ? 'em' : '';
    for (const pag of D.paginas.slice(66, 68)) for (const l of pag.l) {
      const t = plano(l).trim(), f0 = fuente(l.seg[0][0]);
      if (/^Documento de referencia/.test(t)) continue;
      if (l.s === 14) { activo = /^Opciones de metamagia/.test(t); continue; }
      if (!activo) continue;
      if (l.s === 12) { cur = { nombre: t, coste: '', texto: '' }; lista.push(cur); continue; }
      if (!cur || l.s !== 10) continue;
      if (/Italic/.test(f0) && /^Coste:/.test(t)) { cur.coste = t.replace(/^Coste:\s*/, ''); continue; }
      cur.texto = unir(cur.texto, textoSegs(l.seg, estilo));
    }
    return { metamagia: lista.map(x => ({ id: slug(x.nombre), nombre: x.nombre, coste: x.coste, html: '<p>' + aHTML(x.texto) + '</p>' })), avisos: lista.length === 10 ? [] : ['metamagia: ' + lista.length] };
  }
  window.parsearMetamagia = parsearMetamagia;

  window.parsearSRD = function () {
    const estados = parsearEstados();
    const { monstruos, avisos } = parsearMonstruos();
    const rc = parsearConjuros();
    return { estados, monstruos, conjuros: rc.conjuros, avisos: avisos.concat(rc.avisos) };
  };
})();
