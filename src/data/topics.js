// Temas por palabras clave (español e inglés). Se comparan sin mayúsculas ni tildes.
const RAW = [
  ['code', 'Programación', 'codigo programar programacion programa funcion script bug depurar compilar servidor terminal javascript typescript python java rust react css html git github docker api npm sql code coding programming function debug deploy backend frontend server software'],
  ['ai', 'Datos e IA', 'datos dato excel csv dataset estadistica grafico grafica inteligencia artificial ia prompt modelo claude chatgpt data spreadsheet chart statistics ai llm model dashboard'],
  ['writing', 'Escritura', 'escribir redactar redaccion texto correo carta articulo parrafo resumen resumir corregir ortografia guion poema novela relato write writing email letter essay article paragraph summary summarize proofread poem story draft'],
  ['study', 'Estudio', 'estudiar examen apuntes tarea deberes universidad colegio clase tema temario oposicion aprender explicame study exam homework notes university school lesson learn course explain'],
  ['work', 'Trabajo', 'trabajo empresa cliente reunion proyecto informe presentacion entrevista curriculum negocio marketing ventas job work company client meeting project report presentation interview resume business sales'],
  ['languages', 'Idiomas', 'ingles frances aleman italiano portugues japones traducir traduccion traduce idioma gramatica vocabulario english french german italian portuguese japanese spanish translate translation language grammar vocabulary'],
  ['travel', 'Viajes', 'viaje viajar vuelo hotel itinerario turismo playa maleta aeropuerto ruta travel trip flight itinerary tourism beach airport vacation holiday'],
  ['food', 'Cocina', 'receta cocina cocinar cena comida ingrediente horno tortilla postre pan recipe cook cooking dinner meal ingredient oven dessert bread'],
  ['health', 'Salud y deporte', 'salud medico dieta ejercicio entrenamiento gimnasio correr dormir sueno ansiedad health doctor diet exercise workout gym running sleep anxiety fitness'],
  ['games', 'Videojuegos', 'videojuego videojuegos jugar partida consola nintendo playstation xbox steam minecraft mod videogame game gaming console gameplay'],
  ['culture', 'Cine, música y libros', 'pelicula serie cancion musica libro lectura concierto podcast movie film song music book reading concert series'],
  ['design', 'Diseño', 'diseno disenar logotipo cartel tipografia ilustracion figma blender render imagen design logo poster typography illustration image'],
  ['money', 'Finanzas', 'dinero presupuesto ahorro ahorrar factura impuesto hipoteca inversion invertir acciones bolsa money budget saving invoice tax mortgage investment invest stocks'],
  ['home', 'Casa y bricolaje', 'casa mueble pintar pared taladro bricolaje jardin planta limpieza lavadora reparar home furniture wall drill diy garden plant cleaning repair'],
  ['science', 'Ciencia y mates', 'matematicas ecuacion fisica quimica biologia historia ciencia calculo algebra math equation physics chemistry biology science calculus geometry'],
];

const STOP_WORDS = new Set(
  'a al algo ante con cual cuando de del desde donde el ella en entre era es esa ese eso esta este esto fue ha hay he la las le les lo los mas me mi mis muy no nos o para pero por porque que quien se ser si sin sobre su sus te tu tus un una uno y ya yo an and are as at be but by can do for from has have how i if in is it its my of on or so that the then there this to was we what when which who will with you your'.split(' '),
);

export const TOPICS = RAW.map(([id, name]) => ({ id, name }));

export const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const INDEX = new Map();
RAW.forEach(([, , words], i) => {
  for (const word of words.split(' ')) INDEX.set(word, (INDEX.get(word) ?? 0) | (1 << i));
});

const MAX_CHARS = 20000; // Suficiente para saber el tema, y evita analizar documentos enteros pegados.

// Devuelve una máscara de bits: el bit i indica que el texto menciona el tema i.
export function topicMask(text) {
  const clean = text
    .slice(0, MAX_CHARS)
    .replace(/(```|~~~)[\s\S]*?(\1|$)/g, ' ') // bloques de código, también sin cerrar
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ');
  let mask = 0;
  for (const word of normalize(clean).match(/[a-z0-9]+/g) ?? []) {
    if (STOP_WORDS.has(word)) continue;
    // Plurales sencillos: «recetas» → «receta», «canciones» → «cancion».
    mask |= INDEX.get(word) ?? INDEX.get(word.replace(/s$/, '')) ?? INDEX.get(word.replace(/es$/, '')) ?? 0;
  }
  return mask;
}
