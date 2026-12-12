// Tablas del SRD que el extractor de líneas desordena (columnas mezcladas).
// Cada zona indica dónde está la tabla en el PDF; parsear.js salta esas líneas y deja
// un marcador ⟦T:clave⟧, y construirTablas() (en extraer.html, con pdf.js) rehace la tabla
// leyendo la posición de cada palabra.
//   p: página del PDF · x0-x1, yTop-yBot: rectángulo (coordenadas PDF, y hacia arriba)
//   cols: x donde empieza cada columna · cab: líneas con y > cab son cabecera
//   titulo: rótulo de la tabla (las líneas con y > yTop no se leen)
//   tipo 'quitar': tabla que sobra (la tabla general de la clase) · 'recuadro': texto de un recuadro lateral
//   sigue: la zona continúa la tabla anterior (otra columna o página)
//   junto: otra tabla que está al lado (sus líneas vienen mezcladas con las de esta): se pone justo después
(function () {
  const Z = [
    // Tablas generales de cada clase (la app ya tiene sus números): se quitan
    ...[[32, 400, 61], [35, 422, 58], [40, 457, 56], [47, 442, 62], [52, 415, 47], [58, 417, 62], [62, 400, 62],
      [65, 734, 279], [71, 429, 62], [77, 403, 52], [81, 441, 73], [86, 400, 62]]
      .map(([p, yTop, yBot]) => ({ k: 'quitar' + p, tipo: 'quitar', p, x0: 0, x1: 999, yTop: yTop + 1, yBot: yBot - 1 })),
    // Clases
    { k: 'infernal', p: 46, x0: 300, x1: 999, yTop: 735, yBot: 640, cab: 712, cols: [313, 380], titulo: 'Conjuros del infernal' },
    { k: 'vida', p: 51, x0: 300, x1: 999, yTop: 639, yBot: 520, cab: 605, cols: [313, 370], titulo: 'Conjuros del dominio de la vida' },
    { k: 'formasBestia', p: 54, x0: 0, x1: 300, yTop: 497, yBot: 420, cab: 462, cols: [63, 120, 180, 235], titulo: 'Formas de bestia' },
    { k: 'arido', p: 57, x0: 0, x1: 300, yTop: 227, yBot: 120, cab: 192, cols: [63, 125], titulo: 'Terreno árido' },
    { k: 'polar', p: 57, x0: 300, x1: 999, yTop: 735, yBot: 640, cab: 712, cols: [313, 385], titulo: 'Terreno polar' },
    { k: 'templado', p: 57, x0: 300, x1: 999, yTop: 621, yBot: 540, cab: 598, cols: [313, 385], titulo: 'Terreno templado' },
    { k: 'tropical', p: 57, x0: 300, x1: 999, yTop: 519, yBot: 425, cab: 496, cols: [313, 385], titulo: 'Terreno tropical' },
    { k: 'proteccion', p: 57, x0: 300, x1: 999, yTop: 124, yBot: 60, cab: 90, cols: [313, 370, 430, 485], titulo: 'Protección de la naturaleza' },
    { k: 'crearEspacios', p: 66, x0: 300, x1: 999, yTop: 735, yBot: 615, cab: 692, cols: [313, 390, 470], titulo: 'Crear espacios de conjuro' },
    { k: 'draconicos', p: 70, x0: 0, x1: 300, yTop: 265, yBot: 158, cab: 230, cols: [63, 130], titulo: 'Conjuros dracónicos' },
    { k: 'juramentoEntrega', p: 85, x0: 0, x1: 300, yTop: 587, yBot: 455, cab: 552, cols: [63, 128], titulo: 'Conjuros del juramento de entrega' },
    { k: 'ampliarLibro', tipo: 'recuadro', p: 73, x0: 0, x1: 300, yTop: 418, yBot: 85, cab: 400, titulo: 'Ampliar y sustituir un libro de conjuros' },
    { k: 'romperJuramento', tipo: 'recuadro', p: 82, x0: 300, x1: 999, yTop: 243, yBot: 80, cab: 236, titulo: 'Romper tu juramento' },
    // Conjuros
    { k: 'objetoAnimado', tipo: 'cars', p: 121, x0: 300, x1: 999, yTop: 552, yBot: 518, cab: 545, cols: [313, 350, 369, 393, 427, 446, 470, 504, 523] },
    { k: 'presagios', p: 123, x0: 300, x1: 999, yTop: 326, yBot: 232, cab: 303, cols: [313, 385], titulo: 'Presagios' },
    { k: 'confusion', p: 131, x0: 0, x1: 300, yTop: 250, yBot: 82, cab: 240, cols: [63, 93] },
    { k: 'precipitaciones', p: 135, x0: 300, x1: 999, yTop: 617, yBot: 508, cab: 594, cols: [313, 348], titulo: 'Precipitaciones' },
    { k: 'temperatura', p: 135, x0: 300, x1: 425, yTop: 484, yBot: 373, cab: 461, cols: [313, 348], titulo: 'Temperatura', junto: 'viento' },
    { k: 'viento', p: 135, x0: 425, x1: 999, yTop: 484, yBot: 373, cab: 461, cols: [430, 465], titulo: 'Viento' },
    { k: 'materiales', p: 136, x0: 0, x1: 300, yTop: 487, yBot: 390, cab: 464, cols: [63, 170], titulo: 'Materiales' },
    { k: 'escudrinarConoc', p: 147, x0: 0, x1: 300, yTop: 480, yBot: 380, cab: 447, cols: [63, 228] },
    { k: 'escudrinarObjeto', p: 147, x0: 0, x1: 300, yTop: 368, yBot: 280, cab: 335, cols: [63, 228] },
    { k: 'corcel', tipo: 'cars', p: 155, x0: 300, x1: 999, yTop: 740, yBot: 705, cab: 731, cols: [313, 350, 369, 393, 427, 446, 470, 504, 523] },
    { k: 'insecto', tipo: 'cars', p: 159, x0: 0, x1: 300, yTop: 166, yBot: 132, cab: 158, cols: [63, 100, 118, 143, 177, 195, 220, 254, 272] },
    { k: 'dragon', tipo: 'cars', p: 160, x0: 300, x1: 999, yTop: 552, yBot: 518, cab: 545, cols: [313, 350, 369, 393, 427, 446, 470, 504, 523] },
    { k: 'capasPrismaticas', p: 169, x0: 0, x1: 300, yTop: 629, yBot: 105, cab: 606, cols: [63, 100], titulo: 'Capas prismáticas' },
    { k: 'capasPrismaticas', sigue: true, p: 169, x0: 300, x1: 999, yTop: 735, yBot: 622, cab: 722, cols: [313, 350] },
    { k: 'palabraDivina', p: 172, x0: 300, x1: 999, yTop: 735, yBot: 605, cab: 700, cols: [313, 362], titulo: 'Efectos de palabra divina' },
    { k: 'reencarnar', p: 180, x0: 0, x1: 300, yTop: 512, yBot: 425, cab: 500, cols: [63, 100, 192, 225] },
    { k: 'rayosPrismaticos', p: 182, x0: 300, x1: 999, yTop: 553, yBot: 160, cab: 530, cols: [313, 338], titulo: 'Rayos prismáticos' },
    { k: 'teletransporte', p: 187, x0: 300, x1: 999, yTop: 228, yBot: 45, cab: 184, cols: [313, 375, 420, 458, 500], titulo: 'Resultado del teletransporte' }
  ];
  window.ZONAS_TABLA = Z;

  // ¿Esta línea de srd_lineas.json (página pdf, línea) cae dentro de una zona?
  window.zonaDeLinea = function (pag, l) {
    return Z.find(z => z.p === pag && l.y <= z.yTop && l.y >= z.yBot && l.x >= z.x0 - 2 && l.x < z.x1);
  };

  const escH = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // Une trozos de texto respetando guiones de partición
  function juntar(a, b) {
    if (!a) return b;
    if (!b) return a;
    return limpiar(a + ' ' + b);
  }
  // Une etiquetas partidas entre líneas y quita guiones de partición
  function limpiar(s) {
    return s.replace(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[-‑]<\/(em|strong)> <\2>([a-záéíóúüñ])/g, '$1$3')
      .replace(/([A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[-‑] ([a-záéíóúüñ])/g, '$1$2')
      .replace(/([a-záéíóúüñ]) [-‑] ([a-záéíóúüñ])/g, '$1$2')
      .replace(/<\/(em|strong)> <\1>/g, ' ').replace(/<\/(em|strong)><\1>/g, '');
  }
  // Texto con formato de una lista de palabras (items de pdf.js)
  function textoItems(its) {
    let out = '', prevFin = null, prevEst = '';
    for (const i of its) {
      const est = /Bold/.test(i.fn) ? 'b' : /Italic/.test(i.fn) ? 'em' : '';
      let t = escH(i.t);
      const hueco = prevFin !== null && i.x - prevFin > 1.2 && !/^\s/.test(i.t) && !/\s$/.test(out.replace(/<[^>]+>$/, ''));
      if (est !== prevEst) { if (prevEst) out += prevEst === 'b' ? '</strong>' : '</em>'; }
      if (hueco) out += ' ';
      if (est !== prevEst && est) out += est === 'b' ? '<strong>' : '<em>';
      out += t; prevEst = est; prevFin = i.x + i.w;
    }
    if (prevEst) out += prevEst === 'b' ? '</strong>' : '</em>';
    return out.replace(/\s+/g, ' ').replace(/<\/(em|strong)>(\s*)<\1>/g, '$2').trim();
  }

  window.construirTablas = async function (pdf) {
    const cache = {};
    async function itemsPag(p) {
      if (cache[p]) return cache[p];
      const page = await pdf.getPage(p);
      await page.getOperatorList();
      const tc = await page.getTextContent();
      const fn = {};
      const its = tc.items.filter(i => i.str.trim()).map(i => {
        if (!(i.fontName in fn)) { try { fn[i.fontName] = page.commonObjs.get(i.fontName).name || ''; } catch (e) { fn[i.fontName] = ''; } }
        return { x: i.transform[4], y: i.transform[5], w: i.width, t: i.str, fn: fn[i.fontName] };
      });
      return (cache[p] = its);
    }
    const res = {};
    for (const z of Z) {
      if (z.tipo === 'quitar') continue;
      const its = (await itemsPag(z.p)).filter(i => i.x >= z.x0 && i.x < z.x1 && i.y <= z.yTop - (z.titulo ? 3 : 0) && i.y >= z.yBot);
      its.sort((a, b) => b.y - a.y || a.x - b.x);
      const lineas = [];
      for (const i of its) {
        const l = lineas.find(l => Math.abs(l.y - i.y) < 2.5);
        if (l) l.its.push(i); else lineas.push({ y: i.y, its: [i] });
      }
      lineas.forEach(l => l.its.sort((a, b) => a.x - b.x));
      if (z.tipo === 'recuadro') {
        // Párrafo nuevo con sangría (la primera línea de cada párrafo entra unos puntos)
        const cuerpo = lineas.filter(l => l.y < z.cab);
        const base = Math.min(...cuerpo.map(l => l.its[0].x));
        const pars = [];
        for (const l of cuerpo) {
          const t = textoItems(l.its);
          if (!pars.length || l.its[0].x > base + 4) pars.push(t);
          else pars[pars.length - 1] = juntar(pars[pars.length - 1], t);
        }
        res[z.k] = `<div class="srd-recuadro"><p><strong>${escH(z.titulo)}</strong></p>${pars.map(p => '<p>' + p.replace(/<\/strong> ?/, '</strong> ').trim() + '</p>').join('')}</div>`;
        continue;
      }
      const n = z.cols.length;
      const celda = x => { let c = 0; for (let k = 0; k < n; k++) if (x >= z.cols[k] - 3) c = k; return c; };
      const cab = Array(n).fill(''), filas = [];
      for (const l of lineas) {
        const cs = Array.from({ length: n }, () => []);
        for (const i of l.its) cs[celda(i.x)].push(i);
        const txt = cs.map(textoItems);
        if (l.y > z.cab) { txt.forEach((t, k) => cab[k] = juntar(cab[k], t)); continue; }
        if (!filas.length || (txt[0] && txt.slice(1).some(Boolean))) filas.push(txt);
        else { const f = filas[filas.length - 1]; txt.forEach((t, k) => f[k] = juntar(f[k], t)); }
      }
      if (z.tipo === 'cars') {
        // Fila de características de un perfil: Fue 16 | MOD | SALV ...
        const may = s => s.replace(/^((?:<[^>]+>)*)([a-z])/, (m, t, c) => t + c.toUpperCase());
        const cel = filas.map(f => f.map(may));
        const html = '<table class="srd-tabla srd-cars"><thead><tr>' + ['', 'Mod.', 'Salv.', '', 'Mod.', 'Salv.', '', 'Mod.', 'Salv.'].map(h => `<th>${h}</th>`).join('') + '</tr></thead><tbody>'
          + cel.map(f => '<tr>' + f.map((c, k) => k % 3 === 0 ? `<th>${c}</th>` : `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody></table>';
        res[z.k] = html;
        continue;
      }
      const t = { titulo: z.titulo || '', cab, filas };
      if (z.sigue) { const prev = res[z.k + '__datos']; prev.filas.push(...filas); }
      else res[z.k + '__datos'] = t;
    }
    // Montar el HTML de las tablas normales
    for (const k of Object.keys(res)) {
      if (!k.endsWith('__datos')) continue;
      const t = res[k]; delete res[k];
      res[k.replace(/__datos$/, '')] = (t.titulo ? `<p class="srd-tabla-tit"><strong>${escH(t.titulo)}</strong></p>` : '')
        + '<div class="srd-tabla-caja"><table class="srd-tabla"><thead><tr>' + t.cab.map(h => `<th>${h.replace(/<\/?strong>/g, '')}</th>`).join('') + '</tr></thead><tbody>'
        + t.filas.map(f => '<tr>' + f.map(c => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
    }
    return res;
  };
})();
