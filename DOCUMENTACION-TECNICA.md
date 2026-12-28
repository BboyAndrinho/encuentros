# Encuentros D&D: documentación técnica

Este documento explica cómo está programada la aplicación. Está pensado para un programador o una IA que tenga que entenderla, mantenerla o ampliarla sin haber visto antes el código.

- **La guía para usuarios** está en [README.md](README.md).
- **Versión documentada:** v47 (diciembre de 2026).
- **App publicada:** https://bboyandrinho.github.io/encuentros/

---

## Índice

1. [Qué es](#1-qué-es)
2. [Principios y tecnologías](#2-principios-y-tecnologías)
3. [Archivos](#3-archivos)
4. [Arranque](#4-arranque)
5. [Datos del SRD (solo lectura)](#5-datos-del-srd-solo-lectura)
6. [Datos guardados: el objeto `E`](#6-datos-guardados-el-objeto-e)
7. [Interfaz: rutas, vistas, eventos y hojas](#7-interfaz-rutas-vistas-eventos-y-hojas)
8. [El combate](#8-el-combate)
9. [Personajes: perfil, creador, hoja, subida de nivel y PDF](#9-personajes-perfil-creador-hoja-subida-de-nivel-y-pdf)
10. [Bestiario, conjuros y estados](#10-bestiario-conjuros-y-estados)
11. [Grupos y selección con pulsación larga](#11-grupos-y-selección-con-pulsación-larga)
12. [PWA: sin conexión, versiones y actualización](#12-pwa-sin-conexión-versiones-y-actualización)
13. [Estilos](#13-estilos)
14. [Mapa de `app.js`](#14-mapa-de-appjs)
15. [Convenciones del código](#15-convenciones-del-código)
16. [Recetas: cómo añadir cosas](#16-recetas-cómo-añadir-cosas)
17. [Pruebas](#17-pruebas)
18. [Publicar una versión nueva](#18-publicar-una-versión-nueva)
19. [Herramientas de extracción del SRD](#19-herramientas-de-extracción-del-srd)
20. [Limitaciones y decisiones conocidas](#20-limitaciones-y-decisiones-conocidas)
21. [Instrucciones para una IA que trabaje en el proyecto](#21-instrucciones-para-una-ia-que-trabaje-en-el-proyecto)
22. [Licencia del contenido](#22-licencia-del-contenido)

---

## 1. Qué es

Es una aplicación web instalable (PWA) que ayuda al máster de Dragones y Mazmorras 5.5e (SRD 5.2.1, en español) a llevar los combates en el móvil:

- perfiles y hojas completas de los personajes jugadores;
- encuentros con jugadores, monstruos del SRD y criaturas personalizadas;
- iniciativa, turnos y asaltos;
- puntos de golpe, estados con duración y concentración;
- maestrías de armas, marcas (Marca del cazador, Maleficio), conjuros, espacios y recursos de clase;
- consulta del bestiario, los conjuros y los estados del SRD.

No hay servidor ni cuentas. Todo se guarda en el propio teléfono (`localStorage`) y funciona sin conexión una vez cargada.

Toda la interfaz, los textos y casi todos los nombres del código están en **español**.

## 2. Principios y tecnologías

| Aspecto | Decisión |
|---|---|
| Lenguaje | JavaScript «vainilla» (ES2021+), sin frameworks ni librerías. |
| Compilación | Ninguna. No hay `npm`, ni bundler, ni transpilador: los archivos se sirven tal cual. |
| HTML | Se genera con *template strings* y se vuelca con `innerHTML`. |
| Estado | Un único objeto global `E` que se serializa entero a `localStorage` en cada cambio. |
| Navegación | Rutas en el *hash* de la URL (`#/vista/id`). |
| Ventanas | Elementos `<dialog>` nativos («hojas inferiores»). |
| Sin conexión | *Service worker* propio (`sw.js`) con caché versionada. |
| PDF | Se escribe el PDF «a mano» byte a byte (`hoja-pdf.js`), sin librerías. |
| Alojamiento | GitHub Pages (rama `main`, carpeta raíz del repositorio). |
| Destino | Sobre todo Chrome en Android, en vertical. También funciona en escritorio. |

Las reglas salen siempre del **SRD 5.2.1 en español**. Los textos de reglas que se muestran son los del SRD; no se inventan. Cuando el código aplica una regla, suele llevar un comentario con la página o la sección del SRD.

## 3. Archivos

### En el repositorio (`BboyAndrinho/encuentros`, lo que se publica)

| Archivo | Qué contiene |
|---|---|
| `index.html` | Esqueleto de la página: `#cabecera`, `#vista`, `#pie`, la barra de pestañas `#nav`, `#toast`, y la carga de los scripts. |
| `app.js` | **Casi toda la aplicación** (unas 4 700 líneas): utilidades, reglas, almacenamiento, combate, vistas, creador de personajes, subida de nivel, grupos, selección, marcas, eventos y actualización. |
| `hoja-pdf.js` | Genera la hoja de personaje en PDF (A4). Expone `window.hojaPDF(pj)` y `window.ataquesPJ(pj)`. |
| `hoja-textos.js` | Recorta los textos de rasgos y dotes para el PDF (solo lo útil al nivel del personaje). Expone `window.HOJA_TXT`. |
| `estilos.css` | Todos los estilos. Tema oscuro por defecto y claro automático. |
| `sw.js` | *Service worker*: caché sin conexión y versión (`VERSION`). |
| `manifest.webmanifest` | Datos para instalar la app (nombre, iconos, colores, vertical). |
| `_headers` | Cabeceras para alojamientos tipo Netlify (en GitHub Pages no se usa). |
| `datos/srd.js` | `window.SRD`: monstruos, conjuros y estados del SRD (≈ 1 MB). Generado. |
| `datos/creacion.js` | `window.CREACION`: clases, especies, trasfondos, dotes, armas, maestrías… (≈ 210 KB). Generado. |
| `datos/resumenes.js` | `window.RESUMENES`: frase clave de cada conjuro para el PDF. Generado. |
| `iconos/` | Icono SVG y PNG de 192 y 512 px. |
| `reglas/SRD-5.2.1-es.pdf` | El PDF del SRD 5.2.1 en español (≈ 9 MB, CC BY 4.0), del que salen todos los datos. Se enlaza desde Ajustes → Reglas y desde el README. **No está en `ARCHIVOS`** (sería demasiado para la caché inicial): el *service worker* lo guarda la primera vez que se abre con internet. |
| `README.md` | Guía para usuarios. |
| `DOCUMENTACION-TECNICA.md` | Este documento. |
| `CLAUDE.md` | Resumen corto para asistentes de IA, que remite a este documento. |
| `herramientas/` | Extractor del PDF, parseadores, servidor local de pruebas y *scripts* de pruebas automáticas (ver [§17](#17-pruebas) y [§19](#19-herramientas-de-extracción-del-srd)). No forman parte de la app: no están en `index.html` ni en `ARCHIVOS` de `sw.js`. |
| `.gitignore` | Deja fuera de GitHub los resultados de `herramientas/salida/` que se pueden volver a generar (solo se sube `tablas.json`). |

### Fuera del repositorio (carpeta local del autor)

La carpeta de trabajo del autor contiene `app/` (el repositorio) y, además:

| Carpeta | Qué contiene |
|---|---|
| `Reglas/` | El PDF original del SRD 5.2.1 en español (la misma copia está en el repositorio, en `reglas/`). |
| `ejemplos-hoja/` | PDF de ejemplo usados para diseñar la hoja. |
| `.claude/launch.json` | Configuración del servidor local («servidor», puerto 8123). |
| `LEEME.md` | Guía para el autor sobre cómo publicar en GitHub Pages. |

**Estas carpetas no están en GitHub**, pero no hacen falta: con el repositorio basta para probar la app, lanzar las pruebas automáticas y regenerar los datos del SRD (ver [§19](#19-herramientas-de-extracción-del-srd)).

## 4. Arranque

`index.html` carga, en este orden y sin `defer` ni módulos:

1. `datos/srd.js` crea `window.SRD`.
2. `datos/creacion.js` crea `window.CREACION`.
3. `datos/resumenes.js` crea `window.RESUMENES`.
4. `app.js` hace todo lo demás.
5. `hoja-textos.js` crea `window.HOJA_TXT`.
6. `hoja-pdf.js` crea `window.hojaPDF` y `window.ataquesPJ`.

`hoja-pdf.js` y `hoja-textos.js` usan funciones globales de `app.js` (`modDe`, `CR`, `caPJ`, etc.), así que tienen que cargarse después de él. `app.js` solo llama a `hojaPDF`/`ataquesPJ` cuando el usuario interactúa, es decir, después de que se hayan cargado.

Todo `app.js` vive en el ámbito global del *script* (no es un módulo). Las declaraciones `function` se elevan (*hoisting*), pero las `const`/`let` no. Esto importa en un caso concreto: **el objeto de botones `A` se declara hacia la línea 1626 con `const A = {}`, así que cualquier `A.algo = …` tiene que ir después**. Si no, salta el error «Cannot access 'A' before initialization» y la app no arranca.

Al final de `app.js`:

```js
render();                 // pinta la ruta actual
recuperarCopiaPruebas();  // solo en localhost: recupera datos de prueba si el almacenamiento está vacío
```

Antes de eso se registran los manejadores globales y el *service worker*.

## 5. Datos del SRD (solo lectura)

Los tres archivos de `datos/` se generaron a partir del PDF del SRD con las herramientas de [§19](#19-herramientas-de-extracción-del-srd). Son JSON asignado a una variable global. **No se editan a mano salvo correcciones puntuales**, que conviene repetir también en `herramientas/salida/`.

### `window.SRD` (`datos/srd.js`)

| Clave | Cantidad | Campos de cada elemento |
|---|---|---|
| `monstruos` | 330 | `id, nombre, tamano, tipo, alineamiento, ca, caTexto, ini, pg, pgDados, car[6] {valor, mod, …}, bc, vd, px, categoria, pagina, campos {Inmunidades, Sentidos, …}, secciones[] {titulo, intro, entradas[] {nombre, html}}` |
| `conjuros` | 339 | `id, nombre, nivel (0 = truco), escuela, clases[], tiempo, alcance, componentes, duracion, concentracion, ritual, tipo, html` |
| `estados` | 15 | `id, nombre, html` (agarrado, apresado, asustado, aturdido, cansancio, cegado, derribado, ensordecido, envenenado, hechizado, incapacitado, inconsciente, invisible, paralizado, petrificado) |

Al arrancar, `app.js` prepara índices:

- `MONS` / `MON` (Map por id), con los campos derivados `_n` (texto normalizado para buscar), `_vd` (VD numérico) y `_leg` (usos de acciones legendarias).
- `CONJS` / `CONJ` (Map por id) / `CONJ_N` (Map por nombre normalizado).
- `EST` (Map de estados por id).

`enlazarConjuros(html)` convierte las cursivas del SRD que coinciden con un conjuro en botones que abren su ficha.

`analizarEntrada(e)` lee de una acción de monstruo su tirada de ataque, su salvación y sus daños, con expresiones regulares sobre el texto del SRD. `usosDeMonstruo(m)` detecta usos limitados: «(2/día)», «(Recarga 5–6)», «se recarga tras un descanso» y los conjuros «2/día:».

### `window.CREACION` (`datos/creacion.js`, en el código `CR`)

| Clave | Contenido |
|---|---|
| `clases` (12) | `id, nombre, caracteristica, dado, salvaciones, habilidades {n, opciones \| cualquiera}, armas, armaduras, equipo, equipoOpciones {A, B[, C]}, rasgos[] {nivel, nombre, html}, subclase` |
| `especies` (9) | `id, nombre, tipo, tamanos, tamanoTexto, velocidad, vision, rasgos[], linaje {rasgo, opciones[]}` |
| `trasfondos` (4) | `id, nombre, caracteristicas[3], dote, doteId, habilidades, herramienta, equipoOpciones` |
| `dotes` (17) | `id, nombre, categoria, nivelMin, repetible, requisitos, html` |
| `armas` (38) | `id, nombre, categoria, tipo, dano, propiedades, maestria` |
| `maestrias` (8) | `id, nombre, texto` (Debilitar, Derribar, Empujar, Hender, Mellar, Molestar, Ralentizar y Rozar) |
| `habilidades` (18), `herramientas` (37), `invocaciones` (28), `metamagia` (10), `alineamientos` (9), `idiomas` | Tablas de apoyo. |
| `puntuaciones` | Conjunto estándar, compra de puntos, reparto recomendado por clase. |
| `tablas` | Tablas por clase (columnas de la tabla de rasgos). |

### `window.RESUMENES` (`datos/resumenes.js`)

`{ idConjuro: "frases clave" }`. Son frases tomadas literalmente del texto del conjuro en el SRD (nunca inventadas) que se usan en la hoja PDF. Se generan con `herramientas/resumenes.pl`.

### Tablas de reglas escritas en `app.js`

Algunas tablas del SRD están directamente en el código:

- `ESPACIOS_COMPLETO`, `ESPACIOS_MEDIO`, `PACTO_BRUJO`: espacios de conjuro por nivel.
- `RECURSOS_ESPECIE`: atributos de especie con usos limitados (SRD, págs. 90–93). `recursosEspecie(pj)` da los de un personaje con hoja, según su linaje, y `recursosDe(pj)` los junta con los de clase. `ponerRecursos` los añade o actualiza. A los personajes anteriores a la v41 se los pone `completar()` una sola vez (`pj.recEspecie`). En el PDF, los conjuros de linaje no salen en «Recursos» porque ya llevan sus casillas en la página de conjuros (igual que el de Iniciado en la magia, que por eso no es un recurso).
- `RECURSOS_CLASE`: furia, inspiración bárdica, canalizar divinidad, forma salvaje, enemigo predilecto, tomar aliento, acción súbita, indómito, hechicería innata, puntos de hechicería, recuperación arcana, puntos de concentración, imponer las manos. Cada uno lleva su máximo por nivel y cómo se recupera (`'uno'`, `'corto'` o `'largo'`).
- `SALVACIONES_CLASE`, `PX_TABLA` (presupuesto de PX para la dificultad), `INCAPACITANTES`, `ARMADURAS`, `PAQUETES`, `HERR`, `ORDENES`, `MAESTRIA_MARCA`, `MARCAS`, entre otras.

## 6. Datos guardados: el objeto `E`

Todo lo que crea el usuario está en la variable global `E`.

- **Clave en `localStorage`:** `encuentros-dnd-v1`.
- **Cargar:** `cargar()` lee y llama a `completar()`.
- **Guardar:** `guardar()` serializa `E` entero. Se llama después de **cualquier** cambio.
- **Migraciones:** `completar(d)` rellena los campos que falten (`gruposPJ`, `gruposEnc`…). Es el sitio para añadir valores por defecto a campos nuevos, de modo que las copias antiguas sigan funcionando.
- **Persistencia:** se pide `navigator.storage.persist()` para que el navegador no borre los datos.

```js
E = {
  version: 1,
  personajes: [ Personaje ],
  encuentros: [ Encuentro ],
  ajustes: { pantalla: true },     // mantener la pantalla encendida en combate
  gruposPJ:  [ { id, nombre, cerrado } ],
  gruposEnc: [ { id, nombre, cerrado, pjs: { [idPersonaje]: estado compartido } } ],   // ver §11
  borradorPJ: Borrador | null,     // personaje a medio crear (creador paso a paso)
  subidaPJ:  Subida | null         // subida de nivel en curso
}
```

La **copia de seguridad** (Ajustes → Guardar copia) es exactamente `JSON.stringify(E)` descargado como `encuentros-dnd-AAAA-MM-DD.json`. Restaurarla sustituye `E` entero tras pasar por `completar()`.

### Personaje (`E.personajes[]`)

Hay dos clases de personaje:

- **Perfil rápido** (`A.nuevoPJ`): solo datos de combate.
- **Personaje completo**, hecho con el creador (`A.wzCrear`): además tiene `pj.hoja`. `clasePJ(pj)` devuelve su clase si la tiene, y así se distinguen.

```js
{
  id, nombre, jugador, clase /* texto libre, p. ej. "Pícaro elfo" */, nivel,
  ca, pgMax, fue, des, con, int, sab, car,
  salvComp: ['des', 'int'],                 // salvaciones con competencia
  iniDes: true, iniBC: false, alerta: false, iniExtra: 0,  // cómo se calcula su iniciativa
  pasiva, pasivaExtra, notas,
  conjuros: [idConjuro],
  espacios: { max: [9 números], usados: [9 números] },     // espaciosPJ(pj) lo crea si falta
  pacto: { max, usados, nivel },                           // Magia del pacto (brujo)
  recursos: [ { id, clave?, nombre, max, usados, descanso } ],  // clave = id de RECURSOS_CLASE o RECURSOS_ESPECIE
  recEspecie /* ya se le pusieron los recursos de especie */,
  hoja: {                                   // solo en personajes completos
    clase, trasfondo, especie, linaje, aptitud, tamano, alineamiento, ordenClase,
    maestria: [nombres de armas], invocaciones, armaduras, armas,
    armadura /* id de ARMADURAS */, escudo, armaduraMago, caExtra,
    inventario: [ { id, n, c, de } ], monedas: { ppt, po, pe, pp, pc },
    grimorio, habilidades, pericia, dotes, idiomas, herramientas, equipo, equipoActual,
    elecciones, conj, magia, conjEspecie, conjSiempre,
    tiradas, orden, bonus, descripcion, personalidad, retrato /* JPEG en data URL */, creado
  }
}
```

**Los espacios, la Magia del pacto y los recursos se guardan en el perfil, no en el encuentro.** Así, un mismo personaje gasta de la misma reserva en cualquier encuentro, y los descansos de la pestaña Personajes los recuperan para todos. Se modifican con `cambiarUsoPJ(pj, clave, delta, campo)`, donde `clave` es `'esp:N'`, `'pacto'` o `'rec:id'`.

`sincronizarPJ(pj, campo)` copia los cambios del perfil (nombre, nivel, CA, Destreza, PG máximos, iniciativa, Alerta) a ese jugador en todos los encuentros donde aparece.

### Encuentro (`E.encuentros[]`)

```js
{
  id, nombre, notas, mod /* fecha de última modificación, para ordenar */,
  grupo /* id de E.gruposEnc, opcional */,
  participantes: [ Participante ],
  combate: Combate | null,   // null = en preparación
  resumen /* resumen del último combate, opcional */,
  sg /* grupo con el que ya está cuadrado (también en cada participante 'pj'), ver §11 */
}
```

### Participante (`encuentro.participantes[]`)

Se crea con `base()`, que pone los valores por defecto, a través de `participanteDePJ(pj)`, `participanteDeMon(m, nombre)` o el formulario de criatura personalizada.

```js
{
  id, tipo: 'pj' | 'monstruo' | 'otro', ref /* id del personaje o del monstruo */,
  nombre, nombreAuto /* true si el nombre lo puso la app («Bandido 2») */,
  nivel, ca, pg, pgMax, pgTemp, desMod, bc, px, vd, alerta, aliado,
  ini: { tirada, usarDes, usarBC, extra, manual, cambio },   // ver §8.1
  estados: [ Estado ],
  conc /* concentrándose */, reaccion /* reacción usada */,
  leg: { max, usadas } | null,                    // acciones legendarias
  usos: [ { id, nombre, max, usados, tipo: 'dia' | 'recarga' | 'descanso', rango, conjuro } ],
  muerte: { ok, ko }, estable, derrotado, notas
}
```

Un participante de tipo `'pj'` es una **copia** de los datos de combate del personaje. Los PG, estados, etc. de cada encuentro son independientes, **salvo entre los encuentros de un mismo grupo**, que los comparten (ver «Jugadores compartidos» en el §11). Los recursos (espacios, usos) se leen siempre del perfil a través de `ref`.

### Estado (`participante.estados[]`)

Se crea con `nuevoEstado(id, extra)`. Sirve para los estados del SRD, los efectos libres («Otro efecto…»), las marcas de maestría y las marcas de conjuro.

```js
{
  uid, id /* id del SRD, 'otro', 'marca' o el de un efecto */, nombre,
  rondas: null | número,        // null = sin límite
  momento: 'fin' | 'inicio',    // se descuenta al final o al inicio del turno de…
  cuentaEn: null | pid,         // …este participante (null = el propio afectado)
  saltar: true?,                // aplicado durante el turno que lo cuenta: ese final no descuenta
  ts: { car: 'Sab', cd: 14 } | null,   // salvación al final de cada turno para librarse
  nota, nivel /* cansancio */, auto /* inconsciente puesto por la app al caer */,
  origen: pid | null,           // quién lo causa
  vinculo: null | 'conc' | 'cae',   // termina si el origen pierde la concentración / queda incapacitado o cae
  maestria: 'ralentizar' | …,   // marca de maestría de arma
  marca: 'marca-del-cazador' | 'maleficio' | undefined   // con id 'marca'
}
```

### Combate (`encuentro.combate`)

```js
{
  asalto: 1,
  orden: [pid, …],     // orden de turnos (iniciativa de mayor a menor)
  turnoId: pid,        // a quién le toca
  avisos: [ { t, tipo: 'info' | 'bueno' | 'malo', accion: { q, pid, uid, txt } } ],
  log: [ { a: asalto, t: texto } ]   // historial, máximo 300 entradas
}
```

### Datos en memoria que no se guardan

- `pilasDeshacer[idEncuentro]`: pila de deshacer del combate. Se pierde al recargar la app.
- `hojas`: ventanas abiertas.
- `SEL`: selección con pulsación larga.
- `FB`, `FC`, `FA`, `FP`: filtros del bestiario, de los conjuros, del buscador de monstruos y de la lista de conjuros del personaje.
- `modoReordenar` y `desplazarAlTurno`: estado de la vista de combate.

### Copia de prueba en el ordenador

Solo cuando la app se abre en `localhost` (`ES_PRUEBAS`):

- `guardar()` también envía `E` a `POST /__guardar?nombre=datos-prueba.json`, y el servidor local lo escribe en `herramientas/salida/`.
- Si el almacenamiento está vacío al arrancar, `recuperarCopiaPruebas()` lo recupera de ahí.

Existe porque el navegador de pruebas puede borrar su `localStorage` al reiniciarse. En la app publicada no hace nada.

## 7. Interfaz: rutas, vistas, eventos y hojas

### 7.1 Rutas

La ruta está en el *hash*: `#/vista/id`. `ruta()` devuelve `{ v, id }`. Al cambiar el *hash* (evento `hashchange`) se llama a `render()`.

| Ruta | Vista | Pestaña |
|---|---|---|
| `#/encuentros` | Lista de encuentros (inicio) | Encuentros |
| `#/encuentro/ID` | Preparar un encuentro | Encuentros |
| `#/combate/ID` | Combate en curso (sin barra de pestañas) | Encuentros |
| `#/ajustes` | Ajustes y copia de seguridad | Encuentros |
| `#/personajes` | Lista de personajes | Personajes |
| `#/personaje/ID` | Perfil editable | Personajes |
| `#/hoja/ID` | Hoja completa (personajes del creador) | Personajes |
| `#/crear` | Creador paso a paso | Personajes |
| `#/subir/ID` | Subir de nivel | Personajes |
| `#/bestiario` y `#/monstruo/ID` | Bestiario y ficha | Bestiario |
| `#/conjuros` y `#/conjuro/ID` | Lista de conjuros y ficha | Conjuros |
| `#/estados` | Estados del SRD | Estados |

`TAB_DE` indica qué pestaña se marca en cada ruta. Para navegar desde el código se usa `navegar(hash)` en vez de tocar `location.hash`: primero cierra las hojas abiertas y cuadra el historial.

### 7.2 Vistas y pintado

`VISTAS[nombre](id)` devuelve un objeto descriptor, o `null` si el id no existe (entonces se pinta la lista de encuentros):

```js
{ titulo, atras /* hash del botón Volver */, izq /* HTML que sustituye al botón Volver */,
  acciones /* HTML de los botones de la cabecera */, html /* contenido */,
  pie /* barra inferior fija */, sinNav /* ocultar pestañas */, alPintar /* función tras pintar */ }
```

- `render()` pinta la cabecera, `#vista` y `#pie`, marca la pestaña activa, sube el *scroll* al cambiar de ruta, centra la carta del turno en combate y activa o suelta el bloqueo de pantalla.
- `refrescar()` es `render()` más volver a pintar todas las hojas abiertas que no sean `fija`.

**El patrón es siempre el mismo: modificar `E`, llamar a `guardar()` y llamar a `refrescar()`.** No hay DOM virtual: se vuelve a generar el HTML entero. Para no perder el foco al escribir, los campos de texto (`data-in`) actualizan `E` sin volver a pintar, o solo pintan una parte concreta.

### 7.3 Eventos delegados

No se ponen manejadores en cada botón. Hay cuatro escuchas globales en `document`:

| Atributo en el HTML | Evento | Tabla de funciones | Ejemplo |
|---|---|---|---|
| `data-a="nombre"` | `click` | `A.nombre(el, evento)` | `<button data-a="siguienteTurno">` |
| `data-in="nombre"` | `input` | `I.nombre(el, evento)` | `<input data-in="encNombre">` |
| `data-ch="nombre"` | `change` | `C.nombre(el, evento)` | `<input type="file" data-ch="importar">` |
| `keydown` | Intro/espacio | — | Intro en las casillas d20 salta a la siguiente; Intro o espacio en una carta la abre. |

Los datos que necesita el manejador viajan en atributos `data-*` (`data-pid`, `data-id`, `data-k`, `data-d`…). Ejemplo:

```html
<button data-a="usoPJ" data-pj="ID" data-k="esp:2" data-d="1">
```

`A.usoPJ` lee `el.dataset.pj`, `el.dataset.k` y `el.dataset.d`.

### 7.4 Hojas (ventanas inferiores)

`abrirHoja(render, { fija, alPintar, alCerrar })` crea un `<dialog class="hoja">` y lo abre con `showModal()`.

- `render(h)` devuelve el HTML. Si devuelve `null`, la hoja se cierra sola (útil cuando lo que muestra ya no existe).
- Las hojas **no fijas** se vuelven a pintar con cada `refrescar()`, conservando el *scroll* y los `<details data-k>` abiertos. Las **fijas** (formularios) no se repintan, para no borrar lo que el usuario está escribiendo.
- `hojaActual()` devuelve la de arriba. A la hoja se le pueden colgar datos (`h.encId`, `h.responder`…).
- Tocar fuera de la hoja la cierra.

Ayudantes construidos sobre `abrirHoja`:

- `preguntar(texto, [{ t, v, clase }])` devuelve una promesa con el valor `v` elegido (o `undefined` si se cierra).
- `pedirNumero(titulo, valor, { ayuda, textoVaciar })` devuelve una promesa con un número.
- `toast(mensaje)` muestra un aviso breve. Se coloca dentro de la hoja abierta para que se vea encima.

### 7.5 Botón Atrás de Android e historial

Cada hoja abierta (y el modo selección) ocupa una entrada en el historial del navegador, para que el botón Atrás del móvil la cierre en vez de salir de la pantalla.

Para no añadir y quitar entradas en cada apertura, `programarHistorial()` cuadra la cuenta al final del ciclo con `cuadrarHistorial()`:

```js
dif = hojas.length + (SEL ? 1 : 0) - entradasHoja
// dif > 0  → history.pushState() tantas veces como falten
// dif < 0  → history.go(dif), y se ignora el popstate que eso provoca (ignorarPop)
```

El manejador de `popstate` cierra la hoja de arriba o sale del modo selección. Si había una navegación pendiente (`navPendiente`), se hace cuando el historial ya cuadra.

## 8. El combate

### 8.1 Iniciativa

Cada participante tiene:

```js
ini = { tirada /* lo que salió en el d20 */, usarDes, usarBC, extra, manual, cambio }
```

- `modIni(p)` = Destreza (si `usarDes`) + BC (si `usarBC`, p. ej. por la dote Alerta) + `extra`.
- `totalIni(p)` = `manual` si existe; si no, `tirada + modIni`, o `null` si no ha tirado.
- `ordenar()` ordena por total, luego por Destreza, y en empate los jugadores van primero.
- **Iniciativa fija:** `A.iniFija` pone 10 + modificador a los enemigos sin tirada.
- **Dote Alerta:** `hojaIntercambio` / `intercambiarIni` intercambian la iniciativa con un aliado que no esté incapacitado. Se guarda como `manual` en los dos, con `cambio` = nombre del otro.
- **Refuerzos:** quien se añade con el combate empezado pasa por `hojaIniNuevos`, que pide su tirada (o usa la fija) y lo coloca en el orden con `insertarEnOrden`.

### 8.2 Turnos

- `iniciarCombate(enc)` crea `enc.combate` con el orden y el asalto 1, y salta a quien no deba tener turno.
- `pasarTurno(enc)`:
  1. Llama a `finTurno` del actual: descuenta los estados que se cuentan al final de su turno y avisa de las salvaciones (`ts`) pendientes.
  2. Busca el siguiente con `siguienteId`, que salta a los monstruos derrotados y a los jugadores muertos (`saltar(p)`).
  3. **A los saltados el tiempo les pasa igual:** se ejecutan sus `tick` de inicio y de fin, para que lo que dura «hasta el final de su siguiente turno» termine cuando les habría tocado.
  4. Si se da la vuelta al orden, sube `c.asalto`.
  5. Llama a `inicioTurno` del nuevo: libera la reacción, repone las acciones legendarias, avisa de las tiradas de recarga, descuenta los estados que se cuentan al inicio, avisa de la salvación contra muerte a 0 PG, y recuerda sus estados y su concentración.
- `tick(enc, pid, momento, avisos)` recorre **todos** los participantes y descuenta 1 en `rondas` de los estados cuyo contador es `pid` en ese `momento`. Si llegan a 0, los quita y avisa. Si el estado tiene `saltar`, ese primer descuento se omite: un efecto puesto durante el turno de quien lo cuenta y que dura «hasta el final de su siguiente turno» no termina al final del turno actual.
- **Doble toque:** `A.siguienteTurno` ignora toques separados por menos de 600 ms.

### 8.3 Acciones con deshacer

Toda modificación durante el combate se hace dentro de `accionCombate(enc, fn)`:

```js
function accionCombate(enc, fn) {
  if (enc.combate) instantanea(enc);   // guarda participantes + combate + recursos de los PJ
  try { fn(); revisarVinculos(enc, avisos); }
  finally { guardar(); refrescar(); }
}
```

- `instantanea` apila un JSON con `{ p: participantes, c: combate, r: recursosEnc(enc) }`. La pila tiene un máximo de 50 entradas.
- `recursosEnc` incluye los espacios, la Magia del pacto y los recursos de los perfiles de los jugadores del encuentro. Así, deshacer también devuelve lo gastado (por ejemplo, un uso de Enemigo predilecto o un espacio de conjuro).
- `A.deshacer` saca la última instantánea y la restaura. Si un campo de recursos era `null`, lo borra del perfil.
- Al iniciar o terminar el combate la pila se vacía.
- También se usa fuera del combate (ficha del jugador entre encuentros): entonces no hay deshacer y los avisos salen como `toast`.

### 8.4 Reglas automáticas tras cada acción: `revisarVinculos`

Después de cada acción de combate se aplica lo siguiente:

1. Quien se concentra y está incapacitado o a 0 PG pierde la concentración. Cuentan los estados de `INCAPACITANTES` y el estar derrotado.
2. Un estado con `origen` y `vinculo` termina si:
   - el origen ya no está en el encuentro;
   - es `'conc'` y el origen ha perdido la concentración;
   - es `'cae'` y el origen está incapacitado o ha caído (por ejemplo, un agarre).

Cada cosa que termina genera un aviso y una línea en el historial.

La hoja «Añadir estado» propone el vínculo automáticamente (`proponerVinculo`): `'cae'` para el agarre y `'conc'` si el causante se está concentrando.

### 8.5 Daño, curación y muerte

- `aplicarDanio(enc, p, n, avisos)`:
  - gasta primero los PG temporales;
  - pide salvación de concentración con CD max(10, mitad del daño), con un tope de 30;
  - a 0 PG, un monstruo queda derrotado y un jugador inconsciente (estado `auto`), salvo que el daño sobrante iguale o supere sus PG máximos: entonces es muerte instantánea;
  - el daño a un jugador que ya está a 0 PG suma un fallo de salvación contra muerte;
  - `comprobarVictoria` ofrece terminar el combate cuando caen todos los enemigos que no son aliados.
- `aplicarCuracion` no supera el máximo; si el participante estaba a 0 PG, lo levanta, reinicia las salvaciones contra muerte y le quita el inconsciente automático.
- `aplicarTemp`: los PG temporales no se suman, se queda el mayor.
- **Daño en área:** `hojaArea` aplica daño o curación a varios a la vez, con la opción de la mitad para quien supere la salvación.
- `esInmune` avisa si un monstruo es inmune al estado según su perfil del SRD.

### 8.6 Avisos e historial

`c.avisos` se muestra encima de las cartas. Un aviso puede llevar un botón (`accion.q`) que ejecuta `A.avisoAccion`. Las acciones posibles son:

- `quitarEstado`: «Superada»;
- `quitarConc`: «La falla»;
- `recargar`: «Recargado»;
- `terminar`: «Terminar combate».

`registrar(enc, texto)` añade una línea a `c.log` (historial, visible desde el menú ⋮). Al terminar el combate, `resumenCombate` lee el historial con expresiones regulares para calcular el daño recibido, las curaciones y las caídas de cada jugador, y guarda el resultado en `enc.resumen`.

### 8.7 La carta de cada participante

`carta(enc, p)` pinta una fila del combate. Contiene:

- la iniciativa;
- el nombre (`htmlNombreCarta` pone el número final como insignia delante, para que se vea aunque el nombre se corte);
- un lápiz para renombrar (solo si no es jugador);
- etiquetas de estados, concentración, reacción usada, acciones legendarias y salvaciones contra muerte;
- el escudo con la CA;
- los PG con su barra de color.

Las etiquetas de estados del SRD, de maestrías y de marcas son botones (`A.verMarca`) que abren su explicación con un botón «Quitar». Tocar la carta abre `hojaParticipante(pid)`, la ficha completa en combate, con:

- daño, curación y PG temporales;
- salvaciones contra muerte;
- recordatorio de las reglas de sus estados;
- efectos que causa a otros;
- acciones del monstruo con sus usos;
- en jugadores: características, armas con maestría, marcas, recursos y conjuros;
- estados con sus contadores;
- botones de concentración, reacción y acciones legendarias;
- notas, editar, derrotado, copiar a otro encuentro y quitar.

### 8.8 Maestrías de armas

- `htmlArmasPJ(pj, pid)` lista las armas del jugador con `ataquesPJ(pj)` (de `hoja-pdf.js`), que devuelve el ataque, el daño, la maestría, si el personaje la domina y la CD de la maestría (8 + modificador + BC). Las armas se reconocen por el nombre del objeto del inventario con `armaDe(nombre)`: en singular o plural («Hachas de mano») y con añadidos detrás («Daga +1»). La cantidad no se pone en los ataques (decisión del autor): solo se ve en el equipo. Las armas de `hoja.maestria` salen siempre, aunque no estén en el inventario. Las notas de cada arma dicen siempre «Maestría: X» o «Sin maestría».
- Tocar la maestría muestra su texto del SRD.
- Para Debilitar, Molestar y Ralentizar (`MAESTRIA_MARCA`), `A.maestriaMarcar` / `A.maestriaOk` ponen en el objetivo un estado temporal con `maestria: id`, `origen` = atacante y contador en el turno del atacante. Cada atacante solo tiene una marca de cada maestría: una nueva sustituye a la anterior.
- Derribar pone el estado Derribado.
- `quitarParticipante` borra las marcas temporales de maestría del participante que sale del encuentro.

### 8.9 Marcas de conjuro (Marca del cazador, Maleficio, otra)

Bloque «Marcas en un enemigo» de `app.js`:

- `MARCAS` describe cada conjuro (texto de la nota y si pide característica, como Maleficio).
- `htmlMarcasPJ(enc, p, pj)` muestra en la ficha del jugador las marcas que puede poner y las que tiene activas.
- `hojaMarcar(pid, m)` permite elegir el objetivo y cómo pagar: Enemigo predilecto (`rec:enemigo-predilecto`), un espacio de nivel N, la Magia del pacto, sin gastar, o «Mover» (pasar la marca a otro objetivo sin volver a lanzar el conjuro).
- `A.marcarOk`, dentro de `accionCombate`, hace lo siguiente:
  1. gasta el recurso;
  2. quita la marca anterior del mismo tipo de ese jugador;
  3. activa su concentración;
  4. añade al objetivo `nuevoEstado('marca', { nombre, marca, nota, origen, vinculo: 'conc' })`.
- Como el vínculo es `'conc'`, la marca desaparece sola cuando el jugador pierde la concentración (o cae, o queda incapacitado, o sale del encuentro). No termina cuando cae el marcado, para poder moverla.

### 8.10 Monstruos: nombres, usos y copias

- `crearMonstruos(enc, m, cantidad)` numera los monstruos repetidos: «Bandido 1», «Bandido 2»… Si solo había uno sin número, lo renombra a «… 1». Se salta los nombres ya usados, aunque se hayan puesto a mano.
- `A.renombrar` / `A.renombrarOk` cambian el nombre de una criatura que no sea jugador, ponen `nombreAuto = false` y, en combate, se pueden deshacer.
- `usosDe(p)` da los usos limitados (al día, recarga, descanso). La recarga se recuerda al inicio de su turno.
- «Copiar a otro encuentro» (`A.copiarPart`) copia una criatura con sus PG y usos actuales, por ejemplo un jefe que huye.

### 8.11 Dificultad del encuentro

`dificultad(enc)` suma los PX de los enemigos (sin contar aliados) y los compara con el presupuesto de `PX_TABLA` según el nivel de cada jugador (SRD, «Dificultad de los encuentros de combate»). El resultado es baja, moderada, alta o «por encima de alta». `htmlDificultad` lo pinta como una barra.

### 8.12 Pantalla encendida

En la ruta `#/combate/…`, `gestionarPantalla()` pide un `navigator.wakeLock` si el ajuste está activo, y lo suelta al salir o al pasar la app a segundo plano.

## 9. Personajes: perfil, creador, hoja, subida de nivel y PDF

### 9.1 Perfil (`VISTAS.personaje`)

Es un formulario con los campos del personaje. Cada `input` lleva `data-in="pj" data-k="campo"`. `I.pj` guarda el valor y `C.pjSync` llama a `sincronizarPJ` para actualizar los encuentros. También incluye las salvaciones con competencia, el cálculo de la iniciativa, los conjuros conocidos (`hojaElegirConjuros`) y los recursos y espacios editables (`htmlRecursosPJ(pj, 'perfil')`).

### 9.2 Creador paso a paso (`VISTAS.crear`, prefijo `wz`)

El estado se guarda en `E.borradorPJ` (`WZ()`), así que se puede dejar a medias y seguir más tarde.

- **Pasos (`WZ_PASOS`):** Clase → Trasfondo → Especie → Características → Conjuros → Alineamiento → Detalles → Resumen.
- **Funciones de cada paso:** `wzPasoClase`, `wzPasoTrasfondo`, `wzPasoEspecie`, `wzPasoCaracteristicas`, `wzPasoConjuros`, etc.
- **Validación:** `wzFalta(paso)` dice qué falta en cada paso.
- **Características:** `wzBase` reparte las tiradas según el orden recomendado para la clase; `wzBonus` aplica el +2/+1 o +1/+1/+1 del trasfondo; `wzFinal` da el resultado.
- **Idiomas (paso Detalles):** común + 2 estándar (`w.idiomas`) + los fijos de la clase (`wzIdiomasClase`: Jerga de ladrones, Druídico) + el que da a elegir Jerga de ladrones al pícaro, estándar o inusual (`w.idiomaClase`, `nIdiomaClase`). El explorador elige otros 2 al subir al nivel 2.
- **Resumen:** `wzHoja()` calcula la hoja completa (CA, PG, habilidades, competencias, idiomas, equipo, conjuros…).
- **Creación:** `A.wzCrear` crea el personaje con `pj.hoja`, convierte el equipo en inventario (`equipoAInventario`, que abre los paquetes de `PAQUETES`), rellena los espacios de conjuro y borra el borrador.
- **Elecciones compartidas con la subida de nivel:** maestrías (`FILTRO_MAESTRIA`, `nMaestria`), invocaciones, órdenes (`ORDENES`), pericia, estilos de combate, herramientas (`HERR`) y dotes.

### 9.3 Hoja completa (`VISTAS.hoja`)

Muestra todo lo del personaje, con rasgos de clase hasta su nivel (`rasgosHasta`), especie, dotes, habilidades (`habilidadesPJ`), salvaciones, inventario y monedas (`inventarioPJ`, `pagarMonedas`, `fmtMonedas`), y armadura y escudo puestos.

- **CA:** `caPJ(pj)` es el **único cálculo de la CA**. Lo usan el creador, la hoja y la subida de nivel. Tiene en cuenta armadura, escudo, Defensa sin armadura del bárbaro y del monje, Armadura de mago y `caExtra`. Si el usuario cambia la CA a mano en el perfil, la diferencia se guarda como `caExtra`.
- **Velocidad:** `velocidadPJ` aplica las penalizaciones de la armadura.
- **Edición:** el alineamiento, la apariencia y la historia se editan en la propia hoja (`I.hojaDato`).
- **Idiomas:** `A.editarIdiomas` abre la lista para ponerlos o quitarlos; `faltanIdiomas(pj)` avisa si tiene menos de los que le dan las reglas.
- **Retrato:** `C.retrato` reduce la foto a 720 px, la guarda como JPEG dentro de `pj.hoja.retrato` y la incluye en la copia de seguridad.
- **Cabecera:** iconos de exportar PDF y de editar el perfil.

### 9.4 Subir de nivel (`VISTAS.subir`, prefijo `su`)

El estado se guarda en `E.subidaPJ` (`SU()`).

- **Plan:** `planSubida(pj)` calcula qué toca en el nuevo nivel.
- **Elecciones:**
  - PG (`suPG`): valor fijo o tirada;
  - rasgos nuevos;
  - subclase;
  - mejora de característica o dote (`htmlElegirDote`, `cumpleReq`);
  - conjuros nuevos (`suListaConj`, `nivelMaxConjuro`);
  - maestrías, invocaciones, metamagia y pericia;
  - cambios opcionales que el SRD permite al subir de nivel (`suCambios`, `SU().quitar`).
- **Validación:** `suFalta` dice qué falta.
- **Confirmación:** `A.suConfirmar` aplica todo al personaje.

### 9.5 Hoja en PDF (`hoja-pdf.js` y `hoja-textos.js`)

- `hojaPDF(pj)` devuelve `{ bytes, nombre, paginas }`.
  - Escribe el PDF directamente: objetos, *streams* de dibujo y fuentes Helvetica estándar con codificación Windows-1252. La tabla `ANCHOS` sirve para medir el texto.
  - Las cajas se adaptan a su contenido y el texto largo continúa en la página siguiente.
  - El retrato se inserta como imagen JPEG.
- La hoja refleja **solo lo que está guardado en el perfil**.
- Las distancias se dan en casillas (1 casilla = 1,5 m).
- Los conjuros usan los resúmenes de `RESUMENES`.
- `HOJA_TXT.textoCorto(html, { nombre, tipo, clase, n, pj })` quita del texto del SRD las frases que no sirven para jugar (subidas de nivel, tablas, ejemplos, recomendaciones) y pone el valor que corresponde al nivel. No inventa nada: solo quita frases.
- `A.exportarPDF` descarga el archivo o, si el móvil lo permite, ofrece compartirlo con `navigator.share`.

### 9.6 Descansos

`A.descanso` (en la lista de personajes o en cada grupo) llama a `aplicarDescanso(personajes, 'corto' | 'largo')`:

- **Descanso largo:** recupera todos los espacios, la Magia del pacto y los recursos.
- **Descanso corto:** recupera la Magia del pacto y los recursos según su regla (`reglaRecurso`): `'uno'` recupera un uso, `'corto'` los recupera todos y `'largo'` no recupera nada.

Ahí los PG no se tocan. Los recupera `A.descansoGrupo`, en los grupos de encuentros: el largo pone los PG al máximo, quita los temporales y baja 1 nivel de cansancio; los dos quitan la concentración y los estados con `rondas`, dejan fuera a quien está a 0 PG (SRD, pág. 199) y no se pueden hacer con un combate en curso. Después llama a `aplicarDescanso`.

## 10. Bestiario, conjuros y estados

- **Bestiario:** `VISTAS.bestiario` busca con filtros (`FB`: texto, tipo, VD) y `htmlPerfil(m)` pinta el perfil del SRD.
  - Desde un monstruo se puede añadir a un encuentro (`hojaMonAEncuentro`).
  - Al añadir monstruos a un encuentro, `hojaAnadirMon` usa su propio filtro (`FA`) y una cantidad.
- **Conjuros:** `VISTAS.conjuros` busca con filtros (`FC`: texto, clase, nivel, escuela), `htmlConjuro(c)` pinta la ficha, y desde ella se puede añadir a un personaje (`hojaConjAPJ`). `htmlLanzar` permite lanzarlo en combate gastando un espacio o la Magia del pacto (`A.lanzarConj`). En combate, el gasto se hace dentro de `accionCombate`, así que se puede deshacer.
- **Estados:** `VISTAS.estados` muestra el texto del SRD. `REGLAS` / `htmlReglas` dan un recordatorio corto, fiel al Glosario del SRD, de lo que implica cada estado. Ese recordatorio se ve en la ficha del participante.

## 11. Grupos y selección con pulsación larga

### Grupos

`E.gruposPJ` y `E.gruposEnc` guardan `{ id, nombre, cerrado }`. Cada personaje o encuentro está como mucho en un grupo (campo `.grupo`).

- **`GR`** describe los dos tipos (`pj` y `enc`).
- **Pintado:**
  - `htmlGrupos(tipo, fila)` pinta cada grupo como un `<details class="grupo">` plegable;
  - lo que no tiene grupo sale debajo, bajo «Sin grupo»;
  - el estado plegado se guarda en `cerrado`.
- **Grupo de personajes:** tiene sus propios botones de descanso.
- **Grupo de encuentros:** tiene «Nuevo encuentro aquí» y «Añadir encuentros» (`A.anadirAGrupo`, que lista primero los encuentros existentes).
- **Desde un encuentro:** «Añadir a un grupo» o «Cambiar» (`hojaGrupoDeEnc`).

### Jugadores compartidos en un grupo de encuentros

`g.pjs[idPersonaje]` guarda cómo está cada jugador en ese grupo: `{ ca, pgMax, pg, pgTemp, conc, estable, muerte, notas, estados }`. Los participantes de los encuentros siguen siendo copias, y `sincronizarGrupos()` las cuadra. **Se llama sola dentro de `guardar()`** y al arrancar, así que cualquier código que cambie un participante y guarde ya queda compartido.

1. Si en un encuentro ya cuadrado (`p.sg === g.id`) el jugador es distinto de lo guardado, ha cambiado ahí: vale lo suyo.
2. Un encuentro que llega al grupo (`enc.sg !== g.id`) toma lo del grupo, salvo que su jugador venga tocado y en el grupo estuviera intacto (o no hubiera nada). Un jugador nuevo en un encuentro ya cuadrado toma siempre lo del grupo.
3. Se copia a los demás. Si otro tiene un combate abierto, antes se apila una instantánea para que se pueda deshacer allí.

- **Origen de los estados:** en `g.pjs`, `origen` y `cuentaEn` son `'pj:' + idPersonaje` o el id del monstruo. `ponerEstadoPJ` los traduce a los participantes de cada encuentro (o `null` si no está) y `estadoPJ` conserva el original para no perderlo.
- **Al duplicar** un encuentro hay que borrar `sg` del encuentro y de sus participantes (si no, la copia curada contaría como un cambio).
- **Interfaz:** `htmlJugadoresGrupo(g)` pinta la lista del grupo. `hojaParticipante(pid, encVida)` es la ficha fuera de la pantalla de combate; mientras está abierta, `encActual()` devuelve ese encuentro, y por eso sirven las mismas acciones (`pgAccion`, `quitarEstado`…).

### Selección (estilo galería de fotos)

`SEL = { t: 'pj' | 'enc', ids: Set }`. Los grupos entran en el conjunto como `'g:' + id`.

- Mantener pulsado 500 ms (o el evento `contextmenu`) entra en el modo selección. Después, cada toque marca o desmarca: un manejador de clic en fase de captura impide abrir el elemento.
- La cabecera muestra una X, «N seleccionados» y la papelera (`vistaSel`).
- `A.borrarSel` pide confirmación. Al borrar un grupo, sus miembros que no estén marcados se conservan.
- El modo selección cuenta como una entrada del historial, así que el botón Atrás del móvil sale de él.

## 12. PWA: sin conexión, versiones y actualización

### `sw.js`

- `VERSION = 'encuentros-vNN'` es el nombre de la caché. **Hay que cambiarlo en cada publicación**, o los móviles seguirán usando la copia vieja.
- `install` descarga todos los archivos de `ARCHIVOS` con `cache: 'reload'` y llama a `skipWaiting()`.
- `activate` borra las cachés de versiones anteriores y llama a `clients.claim()`.
- `fetch` sigue la estrategia *stale-while-revalidate*: responde al momento con la copia guardada y, si hay red, la actualiza en segundo plano para la próxima vez. Ignora los parámetros de la URL (`?b=…`). Si no hay copia ni red, devuelve `index.html`.
- **Si se añade un archivo nuevo a la app, hay que añadirlo a `ARCHIVOS`.**

### Aviso de versión nueva (`app.js`, final)

1. El *service worker* solo se registra en HTTPS, es decir, en la app publicada y no en `localhost`.
2. Al volver a la app desde segundo plano se llama a `reg.update()`.
3. Cuando se activa una versión nueva (`controllerchange`) y ya había una anterior, `mostrarAvisoActualizacion()` empieza a intentar preguntar cada 2 s.
4. `intentarPreguntarActualizar()` **espera** si:
   - hay una hoja abierta;
   - el usuario está escribiendo;
   - se tocó la pantalla hace menos de 1,5 s;
   - la app está en segundo plano;
   - está en combate, en el creador o subiendo de nivel.
5. `preguntarActualizar()` abre una hoja con un botón deslizante (`prepararDesliza`): solo actúa si se arrastra la bola hasta el 95 % y se suelta allí. Entonces recarga la página.
6. «Más tarde» pospone la pregunta una hora (`ESPERA_ACTUALIZAR`). Si se cierra la app, al abrirla ya arranca con la versión nueva.
7. Mientras haya una versión pendiente, Ajustes muestra «Actualizar la app».

## 13. Estilos

`estilos.css` es un único archivo, para móvil y en vertical.

- **Colores:** variables en `:root` (`--fondo`, `--superficie`, `--texto`, `--acento`, `--pj` azul, `--enemigo` rojo, `--turno` verde, `--ok`, `--aviso`, `--peligro`…). El tema claro se aplica con `@media (prefers-color-scheme: light)`.
- **Clases de uso general:**
  - botones: `.btn`, con las variantes `primario`, `secundario`, `peq`, `ancho`, `grande`, `peligro`, `ok`;
  - `.icono`;
  - `.chip` (con `.on` cuando está activo);
  - `.campo`, `.fila2`, `.bloque`, `.bloque-cab`, `.botonera` (`.col` en vertical);
  - `.nota`, `.vacio`, `.aviso`, `.tarjeta`, `.fila`.
- **Combate:** `.carta` (con `.pj`, `.monstruo`, `.otro`, `.aliado`, `.actual` para el turno, `.caido`), `.c-ini`, `.c-nom`, `.c-num`, `.c-ca` (escudo), `.c-der`, `.c-pg`, `.barra`, `.est` (etiquetas; `.marca` con diana, `.conc`, `.muerte`, `.gris`).
- **Hojas:** `dialog.hoja`, `.hoja-asa`, `.hoja-in`, `.hp-cab`.
- **Textos del SRD:** `.srd-tabla`, `.srd-recuadro`, `.srd-cars`.
- `body.con-pie`, `body.con-nav` y `body.seleccionando` ajustan los márgenes y la cabecera según la vista.

## 14. Mapa de `app.js`

Los números de línea son aproximados (v37) y sirven para orientarse. Para encontrar cada bloque, busca su comentario `// ====`.

| Líneas | Bloque |
|---|---|
| 1–45 | Utilidades (`$`, `$$`, `uid`, `esc`, `norm`, `signo`, `slug`, `modDe`, `bcDeNivel`, `num`, `fmt`), `CARS`, iconos `IC` / `ic()` |
| 46–205 | Datos del SRD: índices, `analizarEntrada`, espacios de conjuro, recursos de clase, usos de monstruos, tabla de PX |
| 206–265 | Almacenamiento: `E`, `cargar`, `completar`, `guardar`, copia de pruebas, `encPorId`, `pjPorId`, `partPorId` |
| 266–340 | Iniciativa y creación de participantes (`base`, `participanteDePJ`, `participanteDeMon`, `crearMonstruos`) |
| 340–366 | Dificultad |
| 367–604 | **Lógica del combate**: deshacer, `accionCombate`, `revisarVinculos`, historial, orden, `tick`, `finTurno`, `inicioTurno`, `pasarTurno`, `iniciarCombate`, daño, curación, `nuevoEstado`, `quitarParticipante` |
| 605–714 | Hojas, historial y botón Atrás, `navegar`, `preguntar`, `pedirNumero`, `toast` |
| 715–751 | Rutas, `render`, `refrescar` |
| 752–1170 | Vistas: encuentros, encuentro, combate (`carta`), personajes, personaje, bestiario, conjuros, intercambio de iniciativa, ajustes |
| 1171–1624 | Hojas concretas: reglas de estados, monstruo en combate, armas y maestrías, recursos del PJ, descansos, `hojaParticipante`, añadir jugadores, monstruos y otros, editar, `hojaEstado`, `hojaArea`, iniciativa de recién llegados, menú del combate |
| 1625–2256 | **`const A = {}`** y botones: encuentros, combate, espacios y recursos, usos de monstruos, copiar a otro encuentro, reordenar, historial, terminar combate y resumen |
| 2257–3302 | Creador de personajes (`CR`, `WZ`, `wz*`), armaduras, inventario y dinero, herramientas, pericia, conjuros del creador |
| 3303–3430 | Hoja completa del personaje |
| 3431–3981 | Subir de nivel (`SU`, `su*`) y cambios opcionales |
| 3982–4011 | Botones de personajes y de ajustes (exportar copia, borrar todo) |
| 4012–4198 | Campos: `I` (input) y `C` (change), `sincronizarPJ`, PDF, retrato, importar copia |
| 4199–4330 | Grupos |
| 4331–4450 | Selección con pulsación larga y maestrías (`A.maestriaMarcar`) |
| 4451–4548 | Marcas de conjuro |
| 4549–4571 | Renombrar |
| 4572–4693 | Eventos globales, pantalla encendida, *service worker*, aviso de actualización, arranque |

## 15. Convenciones del código

- **Nombres en español**, cortos: `enc` (encuentro), `p` (participante), `pj` (personaje), `pid` (id de participante), `m` (monstruo), `c` (combate o conjuro, según el contexto), `s` (estado), `av` (lista de avisos), `h` (hoja).
- **Prefijos:**
  - `html…` devuelve un trozo de HTML;
  - `hoja…` abre una ventana;
  - `wz…` es del creador y `su…` de la subida de nivel;
  - `A.`, `I.` y `C.` son manejadores.
- **Escapar siempre** con `esc()` todo texto del usuario que vaya a HTML. Los `html` del SRD son de confianza y se insertan tal cual.
- **Identificadores** con `uid()`, que combina la fecha y un número aleatorio en base 36.
- **Números escritos por el usuario** con `num(v, porDefecto)`, que acepta el signo menos tipográfico «−».
- **Modificador** con `modDe(puntuacion)` y **bonificador por competencia** con `bcDeNivel(nivel)`.
- **Normalizar texto** para buscar con `norm()`, que pasa a minúsculas y quita las tildes.
- **Cada cambio de datos:** modificar, `guardar()` y `refrescar()`. En combate, siempre dentro de `accionCombate`.
- **Archivos:** UTF-8, finales de línea LF, sangría de 2 espacios, comillas simples, punto y coma.
- Los comentarios explican el **porqué** y citan la regla del SRD cuando hace falta.

## 16. Recetas: cómo añadir cosas

### Un botón nuevo

1. En el HTML: `<button class="btn" data-a="miAccion" data-pid="${p.id}">Texto</button>`.
2. Después de `const A = {}` (lo más seguro es justo antes de `// ============ Eventos globales ============`):

```js
A.miAccion = el => {
  const enc = encActual(); const p = partPorId(enc, el.dataset.pid); if (!p) return;
  accionCombate(enc, () => { /* cambiar p */ });   // en combate
  // fuera de combate: cambiar E; guardar(); refrescar();
};
```

### Una vista nueva

```js
VISTAS.mivista = id => ({ titulo: 'Mi vista', atras: '#/encuentros', html: `…` });
```

Añádela también a `TAB_DE` para que se marque la pestaña correcta. Se enlaza con `href="#/mivista/ID"` o con `navegar('#/mivista/ID')`.

### Un campo guardado nuevo

1. Dale un valor por defecto en `completar()` (si es global), en `base()` (si es de participante) o en el sitio donde se crea.
2. Si el campo se modifica en combate y tiene que poder deshacerse, comprueba que forma parte de `enc.participantes`, de `enc.combate` o de `recursosEnc`.
3. Las copias de seguridad antiguas no lo tendrán: el código tiene que aceptar que sea `undefined`.

### Una ventana

```js
abrirHoja(h => `<div class="hp-cab"><div><h3>Título</h3></div>
  <button class="icono" data-a="cerrarHoja" aria-label="Cerrar">${ic(IC.cerrar)}</button></div> …`,
  { fija: true /* si tiene campos de texto */ });
```

### Un archivo nuevo

Añádelo a `index.html` (en el orden correcto) y a `ARCHIVOS` en `sw.js`.

## 17. Pruebas

No hay un *framework* de pruebas. Las pruebas son *scripts* que se inyectan en la app abierta en el navegador. Están en `herramientas/`, dentro del repositorio.

### Servidor local

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File herramientas\servidor.ps1 -Root . -Port 8123
```

Se ejecuta desde la raíz del repositorio (la carpeta que contiene `index.html` y `herramientas/`). La app queda en `http://localhost:8123/`. En la carpeta local del autor, `.claude/launch.json` lanza lo mismo con `-Root app`. Para obligar a recargar el JavaScript, cambia el parámetro: `?b=2`, `?b=3`… Cambiar solo el *hash* no recarga el *script*.

El servidor también acepta `POST /__guardar?nombre=archivo` para guardar resultados en `herramientas/salida/`.

### *Scripts* de prueba

Se cargan en la consola de la app con:

```js
(0, eval)(await (await fetch('/herramientas/prueba-combate.js')).text());
```

| *Script* | Función | Qué prueba |
|---|---|---|
| `pruebas-creador.js` | `PRUEBAS.*` y `HOJAS.subido(clase, especie, trasfondo, nivel, nombre)` | Recorre el creador y la subida de nivel con muchas combinaciones, revisa los textos del SRD, las tablas, la maqueta en móvil y toca cada opción. `HOJAS.subido` crea un personaje de prueba ya subido de nivel. |
| `prueba-hoja.js` | — | Personajes de prueba para la hoja y el PDF. |
| `prueba-maestrias.js` | `PRUEBA_MAESTRIAS.todo()` | Tabla de armas y maestrías contra el SRD, maestrías por clase y escenarios de duración en combate. |
| `prueba-combate.js` | `PRUEBA_COMBATE.todo({ combates, acciones, semilla, dirigidas })` | Pruebas dirigidas (nombres, CA, marcas) y una simulación aleatoria con semilla de combates completos: daño, curación, estados, maestrías, marcas, renombrar, concentración, derrotados, quitar, refuerzos y deshacer. Después de cada acción comprueba invariantes y, a veces, deshace y compara que todo vuelva a quedar igual. |
| `prueba-armas.js` | `PRUEBA_ARMAS()` | Todas las armas del inventario (singular, plural, «+1», «de plata») y las de los equipos iniciales salen en los ataques. |
| `prueba-grupos.js` | `PRUEBA_GRUPOS.todo({ pasos, semilla })` | Jugadores compartidos en un grupo de encuentros: pruebas dirigidas (daño, estados, deshacer, curar desde el grupo, encuentros que entran y salen, duplicar, restablecer, descansos, datos antiguos) y una simulación al azar que comprueba tras cada paso que cada jugador está igual en todo el grupo. |

Los procesos largos (más de 45 s) conviene lanzarlos con `setTimeout`, guardar el resultado en `window` y consultarlo después. Al terminar, deja el almacenamiento limpio (`localStorage.clear()`) y restaura `herramientas/salida/datos-prueba.json` a una copia vacía.

## 18. Publicar una versión nueva

1. Haz los cambios dentro de `app/`.
2. **Cambia `VERSION` en `sw.js`** (`encuentros-v47` → `encuentros-v48`).
3. Haz el *commit* y súbelo a `main` del repositorio `BboyAndrinho/encuentros`.
4. GitHub Pages lo publica en 1 o 2 minutos. Para comprobarlo, abre `https://bboyandrinho.github.io/encuentros/sw.js` y mira que muestre la versión nueva.
5. Los móviles verán el aviso de versión nueva al volver a abrir la app con conexión.

Los mensajes de *commit* siguen el formato `vNN: qué cambia, en español`.

## 19. Herramientas de extracción del SRD

Están en `herramientas/`. Los datos ya generados están en `datos/`, así que normalmente no hace falta volver a usarlas.

`herramientas/salida/` es donde el servidor local guarda lo que se le envía. En GitHub solo está `tablas.json`. El resto se vuelve a generar y está en `.gitignore`: `srd_lineas.json` (unos 4 MB), `srd.js`, `creacion.json`/`creacion.js` y `datos-prueba.json`. El PDF del SRD 5.2.1 en español está en `reglas/SRD-5.2.1-es.pdf`; con el servidor local se abre en `/reglas/SRD-5.2.1-es.pdf`.

La extracción se hizo a mano, paso a paso, desde la consola del navegador: `extraer(url, desde, hasta, 'srd_lineas.json')` en `extraer.html`, y luego, con ese resultado cargado en `window.D`, las funciones `parsearSRD()` y `parsear*()` de `parsear.js`. No hay un comando único que lo regenere todo.

| Archivo | Qué hace |
|---|---|
| `extraer.html` | Se abre en el navegador con el servidor local. Usa pdf.js (desde un CDN) para leer el PDF del SRD y guarda cada línea con sus fragmentos, fuentes (cursiva y negrita) y posiciones en `salida/srd_lineas.json`. |
| `tablas.js` | `ZONAS_TABLA`: zonas del PDF (página, rectángulo y columnas) donde hay tablas que el extractor de líneas desordena. Tipos: tabla normal, `quitar` (tabla de clase que sobra), `recuadro` (texto lateral) y `cars` (fila de características de un monstruo). También define `construirTablas(pdf)`, que lee la posición de cada palabra con pdf.js y rehace esas tablas; el resultado se guardó en `salida/tablas.json`. Para usarla, carga `tablas.js` en la página de `extraer.html`. |
| `parsear.js` | Se ejecuta en el navegador sobre el resultado de `extraer.html`. Convierte las líneas en monstruos, conjuros, estados, clases, especies, trasfondos, dotes, etc., con HTML limpio (cursivas, negritas, listas y tablas). Escribe `salida/srd.js` y `salida/creacion.json` / `creacion.js`. |
| `resumenes.pl` y `resumenes-a-mano.txt` | *Script* de Perl que elige las frases clave de cada conjuro (solo frases del propio SRD) y escribe `datos/resumenes.js`. Se ejecuta desde la raíz del repositorio: `perl herramientas/resumenes.pl`. El archivo de texto guarda las elecciones hechas a mano. |
| `servidor.ps1` | Servidor web local en PowerShell (ver [§17](#17-pruebas)). |

Algunos textos del SRD en español tenían erratas o párrafos fuera de sitio. Se corrigieron a mano en los datos (también en `herramientas/salida/`). Si se regeneran los datos, hay que repetir esas correcciones.

## 20. Limitaciones y decisiones conocidas

- **Los datos solo están en el teléfono.** No hay sincronización entre dispositivos; para pasar los datos a otro dispositivo se usa la copia de seguridad.
- **El deshacer del combate solo dura mientras la app está abierta** (`pilasDeshacer` está en memoria) y guarda las 50 últimas acciones.
- `app.js` es un archivo grande a propósito: sin herramientas de compilación, un solo archivo es más fácil de servir y cachear. Está dividido en bloques con comentarios `// ====`.
- **Pruebas fuera de la app publicada:** las pruebas automáticas están en `herramientas/` y se lanzan a mano en el servidor local; no hay integración continua.
- **El texto del SRD se analiza con expresiones regulares** (ataques de monstruos, usos/día, recarga, inmunidades). Un monstruo con un formato raro puede no detectarse bien; entonces el máster lo ajusta a mano.
- **Experiencia:** la app calcula la dificultad con los PX, pero el resumen del combate no reparte experiencia (decisión del autor).
- **Tabla por niveles:** la hoja no muestra la tabla de rasgos por nivel de la clase (decisión del autor).
- **Sin pruebas en móvil:** las pruebas automáticas se hacen en el navegador del ordenador, con tamaño de móvil, no en un teléfono real.

## 21. Instrucciones para una IA que trabaje en el proyecto

- **El autor no es programador.** Háblale en español sencillo, sin tecnicismos, y paso a paso.
- **Antes de tocar nada**, lee este documento y busca en `app.js` el bloque afectado (por su comentario `// ====`).
- **En cada cambio publicado:**
  1. cambia `VERSION` en `sw.js`;
  2. haz el *commit* y súbelo a `main`;
  3. comprueba que el `sw.js` publicado muestra la versión nueva.
- **Respeta las reglas del SRD 5.2.1 en español** y no inventes textos de reglas. Si algo no está en el SRD, dilo.
- **Las acciones de combate van dentro de `accionCombate`**, para que se puedan deshacer y se apliquen las reglas automáticas.
- **Los `A.*` nuevos van después de `const A = {}`.**
- **Prueba en el navegador** con el servidor local y, si el cambio afecta al combate, lanza `PRUEBA_COMBATE.todo()` y `PRUEBA_MAESTRIAS.todo()`. Al acabar, deja limpios los datos de prueba.
- **Actualiza este documento y el README** si cambias algo importante.

## 22. Licencia del contenido

Esta obra incluye material procedente del documento de referencia del sistema 5.2.1 («SRD 5.2.1») de Wizards of the Coast LLC, disponible en https://www.dndbeyond.com/srd. La licencia sobre el SRD 5.2.1 se concede de acuerdo con la licencia internacional de atribución/reconocimiento 4.0 de Creative Commons, disponible en https://creativecommons.org/licenses/by/4.0/legalcode.

La app no usa logotipos ni marcas de Dungeons & Dragons. Es compatible con la quinta edición.
