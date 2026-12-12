// Personajes de prueba para la hoja en PDF (solo para probar en el ordenador)
window.HOJAS = (() => {
  const idC = n => { const c = CONJS.find(x => norm(x.nombre) === norm(n)); if (!c) console.warn('sin conjuro', n); return c && c.id; };
  function base(o) { E.borradorPJ = wzNuevo(); Object.assign(WZ(), o); }
  function celia() {
    base({ clase: 'bardo', habClase: ['Acrobacias', 'Engaño', 'Interpretación'], herrClase: HERR().filter(h => h.grupo === 'Instrumento musical').slice(0, 3).map(h => h.nombre), equipoClase: 'A', trasfondo: 'erudito', equipoTras: 'A',
      especie: 'humano', tamano: 'Mediano', habEspecie: 'Investigación', doteHumano: 'habilidoso', habDote: ['Percepción', 'Perspicacia', 'Persuasión'], herrDote: [],
      tiradas: ['17', '14', '13', '13', '11', '7'], orden: ['car', 'con', 'des', 'sab', 'int', 'fue'], modoBonus: '21', alineamiento: 'CB', nombre: 'Celia Cascabel', jugador: '', idiomas: ['Élfico', 'Mediano'],
      descripcion: 'Estatura media y complexión delgada. Rizos castaño rojizos rebeldes, ojos verdes y pecas en nariz y mejillas. Viste un chaleco de rombos de colores remendado sobre la armadura de cuero, con un gorro con cascabel y el laúd a la espalda.',
      personalidad: 'Celia y su hermano mayor Teo eran artistas ambulantes: ella con el laúd y las bromas, él con una voz que callaba tabernas. Celia ha vuelto al festival decidida a subir a ese escenario y averiguar qué pasó.',
      conj: { claseT: ['Burla dañina', 'Luces danzantes'].map(idC), claseC: ['Disfrazarse', 'Hechizar persona', 'Palabra de curación', 'Rociada de color'].map(idC) },
      magia: { trasfondo: { lista: 'mago', apt: 'car', T: ['Ilusión menor', 'Prestidigitación'].map(idC), C: [idC('Escudo')] } } });
    A.wzCrear(); const pj = E.personajes[E.personajes.length - 1];
    Object.assign(pj, { fue: 7, des: 13, con: 15, int: 12, sab: 13, car: 17, pgMax: 10 }); A.rellenarEspacios({ dataset: { pj: pj.id } });
    return pj;
  }
  function subido(clase, especie, trasfondo, nivel, nombre) {
    const pj = PRUEBAS.crear(clase, especie, trasfondo); while (pj.nivel < nivel) if (!PRUEBAS.subir(pj)) break;
    pj.nombre = nombre || pj.nombre; return pj;
  }
  async function guardar(pj, nombre) { const r = hojaPDF(pj); await fetch('/__guardar?nombre=' + nombre, { method: 'POST', body: r.bytes }); return [nombre, r.paginas, r.bytes.length, r.nombre]; }
  return { celia, subido, guardar };
})();
