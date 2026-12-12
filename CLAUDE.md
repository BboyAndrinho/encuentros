# Para asistentes de IA

Lee primero [DOCUMENTACION-TECNICA.md](DOCUMENTACION-TECNICA.md): explica la arquitectura, los datos, el combate, las convenciones y cómo probar y publicar. La guía de uso está en [README.md](README.md).

Reglas básicas:

- El autor no programa: háblale en español sencillo, paso a paso.
- JavaScript sin librerías ni compilación. Casi todo está en `app.js`, dividido en bloques `// ============ … ============`.
- Datos en `localStorage` (objeto global `E`). Patrón: cambiar `E`, luego `guardar()` y `refrescar()`. En combate, siempre dentro de `accionCombate(enc, fn)` (para deshacer y reglas automáticas).
- Los botones usan `data-a="x"` → `A.x`. Los `A.*` nuevos van **después** de `const A = {}`.
- Reglas y textos: solo del SRD 5.2.1 en español; no inventes.
- Al publicar un cambio de la app:
  1. sube `VERSION` en `sw.js`;
  2. haz el *commit* y súbelo a `main`;
  3. comprueba el `sw.js` publicado en https://bboyandrinho.github.io/encuentros/sw.js.
- Archivo nuevo de la app: añádelo a `index.html` y a `ARCHIVOS` en `sw.js`.
- Pruebas: `herramientas/` (servidor local y *scripts* de prueba; ver la sección «Pruebas» de la documentación técnica). No forman parte de la app publicada.
