<h1 align="center">Chatrospectiva</h1>

<p align="center"><strong>Tu 2026 con ChatGPT, Claude o Gemini, en un vídeo con música para tus historias.</strong><br>
Gratis, sin registro y sin instalar nada.</p>

<p align="center"><a href="https://crystalhawkxxx.github.io/chatrospectiva/"><strong>Abrir la web</strong></a> · <a href="PROMPT.md">Prompt para Claude</a> · <a href="README.en.md">English</a></p>

<p align="center">
  <img src="docs/ejemplo.gif" width="270" alt="Vídeo de ejemplo creado con la web, con globos 3D y datos inventados: portada, temas, palabra, momento, perfil, reto y resumen">
</p>

<p align="center"><sub>Ejemplo con datos inventados. El vídeo real lleva música y va a 30 fps.</sub></p>

Si subes tus datos de **Claude**, el vídeo cambia de estilo: arcilla sobre papel, con su propio color y letra.

<p align="center">
  <img src="docs/ejemplo-claude.gif" width="270" alt="Vídeo de ejemplo de la edición Claude, en arcilla y con datos inventados: libros apilados, engranajes, una lupa que busca y un objeto para cada tema">
</p>

## Con ChatGPT, Gemini o Copilot

La IA escribe los textos y **la web crea el vídeo en tu móvil**. Solo hace falta que la IA conteste con texto, así que no gastas el límite de sus herramientas.

1. Abre la web, elige tu IA y pulsa «Copiar prompt».
2. Pégalo en un chat nuevo de tu IA y copia su respuesta.
3. Pega la respuesta en la web y pulsa «Crear mi vídeo».
4. Pulsa «Descargar historia». Si antes quieres cambiar u ocultar algún dato, abre «Revisar, corregir u ocultar datos». En iPhone, pulsa después «Guardar en Fotos o compartir».

<p align="center">
  <img src="docs/movil.png" width="189" alt="La web en un móvil">
</p>

## Con Claude, sin salir del chat

1. Abre [**el prompt**](PROMPT.md) y pulsa el botón de copiar del recuadro.
2. Pégalo en un chat nuevo de Claude, con la memoria y la creación de archivos activadas en Ajustes.
3. Espera unos minutos y descarga el vídeo del propio chat.

Este vídeo es más sencillo que el de la web:

<p align="center">
  <img src="docs/ejemplo-chat.gif" width="225" alt="Vídeo de ejemplo creado dentro del chat con el prompt largo, más sencillo y con datos inventados">
</p>

El mismo prompt sirve para ChatGPT, pero **con la cuenta gratis no es fiable**: en una prueba real se agotó el límite de análisis de datos antes de terminar el vídeo. Si te pasa, copia los textos que te haya dado y pégalos en la web.

## Con cifras exactas: sube tu exportación

ChatGPT y Claude te dejan descargar tus conversaciones, también con la cuenta gratis. La web las lee en tu dispositivo, sin enviarlas a ningún sitio, y cuenta tus mensajes, días activos, racha y hora favorita.

Si la exportación trae los datos, el vídeo también muestra:

- cuánto duró vuestra charla más larga y qué te habría dado tiempo a hacer;
- cuánto tiempo pasó pensando y cuánto consultó internet;
- cuántas palabras te escribió, comparadas con un libro;
- cuántas veces te dio la razón y cuántas rayas largas (—) usó;
- solo con ChatGPT: imágenes creadas, mensajes de voz y emojis, con su favorito.

Puedes corregir u ocultar cada dato antes de crear el vídeo.

La última escena termina con la dirección de la web («Haz el tuyo: …»), para que quien vea tu historia pueda hacerse el suyo. Se quita desmarcando «Mostrar la dirección de esta web al final del vídeo».

| | ChatGPT | Claude |
|---|---|---|
| **Ir directo** | [Pedir mis datos en ChatGPT](https://chatgpt.com/settings/data-controls) | [Pedir mis datos en Claude](https://claude.ai/settings/data-privacy-controls) |
| **Dónde se pide** | App o web: Ajustes > Controles de datos > Exportar datos | Web o programa de ordenador: Ajustes > Privacidad > Exportar datos |
| **Cuánto tarda** | Hasta 7 días. Avisa por correo o SMS | Llega por correo, sin plazo indicado |
| **Qué recibes** | Un ZIP | Un índice (`manifest….json`). Elígelo en la web y te dará el botón para descargar tus conversaciones |
| **El enlace caduca** | A las 24 horas | A las 24 horas |

Cuando tengas el ZIP, abre la web, entra en «Con mis datos» y elígelo sin descomprimir. Si ocupa cientos de megas, mejor desde un ordenador.

## Las tres formas de hacerlo

| | En el chat | En la web, con un prompt | En la web, con tu exportación |
|---|---|---|---|
| **Para quién** | Claude, o ChatGPT de pago | ChatGPT gratis, Gemini y Copilot | Quien quiera cifras exactas |
| **Quién crea el vídeo** | ChatGPT o Claude | Tu navegador | Tu navegador |
| **Qué muestra** | Temas, palabra, momento, perfil y reto | Lo mismo, con globos 3D | Mensajes, días activos, racha, hora favorita… |
| **De dónde sale** | De lo que la IA recuerda | De lo que la IA recuerda | De contar tus mensajes |

Lo que recuerda una IA puede tener errores. Por eso el prompt no pide cifras: no puede contar tus chats y se las inventaría.

## Cómo funciona por dentro

**En el chat:** el prompt incluye un programa corto en Python. La IA rellena tus textos, lo ejecuta en su propio entorno y te entrega un MP4 de menos de 30 segundos. No tienes que ver ni tocar el código.

**En la web:**

```mermaid
flowchart LR
  A[Respuesta de tu IA] --> C[Resumen que puedes corregir]
  B[ZIP de ChatGPT o Claude] --> C
  C --> D[Escenas 3D, texto y música]
  D --> E[Vídeo MP4]
```

Todos estos pasos ocurren en tu navegador:

- **Lectura:** la respuesta o el ZIP se leen en tu dispositivo. Los archivos grandes se procesan por partes para no bloquear la página.
- **Imagen:** tus palabras y cifras se convierten en globos 3D hinchados por código (en Claude, en figuras de arcilla), sin modelos ni imágenes. Cada fotograma se dibuja con Three.js y canvas. La vista previa y el vídeo usan el mismo código.
- **Música:** se compone por código, a 128 pulsaciones por minuto, y cada escena entra a compás.
- **Vídeo:** el navegador lo codifica fotograma a fotograma y comprueba que esté completo antes de descargarlo.

El resultado es un MP4 vertical de 1080 × 1920, con H.264 y AAC, de menos de 60 segundos. El texto queda dentro de las zonas seguras de Instagram.

## Privacidad

- Este proyecto no tiene servidor, cuentas, cookies ni analíticas.
- La web publicada bloquea las conexiones a otros sitios con una política de seguridad (CSP), también en la parte que lee tus archivos.
- El prompt sí lo lee la IA en la que lo pegas, con las condiciones de ese servicio.
- El prompt pide que no salgan nombres ni temas íntimos, pero **revisa el vídeo antes de publicarlo**.
- Si encuentras un fallo de seguridad, avísalo en privado como explica [SECURITY.md](SECURITY.md).

## Preguntas frecuentes

<details>
<summary><strong>Mi IA dice que no puede ver mis chats</strong></summary>

Activa la memoria o el historial de chats en sus ajustes y prueba en un chat normal. Si tu cuenta no lo incluye, pulsa «Prefiero rellenarlo a mano».
</details>

<details>
<summary><strong>La IA me enseña código en vez del vídeo</strong></summary>

Escríbele: «Ejecuta tú el programa y dame el archivo MP4». Si dice que no puede o que has llegado al límite, usa la web.
</details>

<details>
<summary><strong>La web no reconoce la respuesta</strong></summary>

Escríbele a tu IA: «Devuélveme solo el bloque de código con el JSON». Después copia la respuesta entera.
</details>

<details>
<summary><strong>No puedo crear o descargar el vídeo</strong></summary>

Si has abierto la web desde Instagram o TikTok, usa «Abrir en el navegador». La web está probada en Edge, Brave y Firefox de ordenador (versiones de diciembre de 2026) y en un iPhone; **Safari de Mac está sin probar**. Firefox solo ofrece WebM, y la web explica cómo convertirlo a MP4.
</details>

<details>
<summary><strong>En iPhone, el vídeo no aparece en Fotos</strong></summary>

El iPhone guarda las descargas en la app Archivos, no en Fotos. Cuando el vídeo esté listo, pulsa «Guardar en Fotos o compartir» y elige «Guardar vídeo». Si ya lo habías descargado, ábrelo en Archivos (carpeta Descargas), pulsa el botón de compartir y elige «Guardar vídeo».
</details>

<details>
<summary><strong>El móvil ha descomprimido el ZIP</strong></summary>

Elige todos los archivos que empiecen por «conversations» a la vez. Si falta alguna parte numerada, la web te avisa.
</details>

## Para desarrollar

Necesitas [Node](https://nodejs.org) 22.12 o superior.

```bash
npm install
npm run dev     # abre la app en http://localhost:5173
npm test        # comprueba cálculos, lectura y duración del vídeo
npm run build   # genera la web en dist/
```

| Carpeta | Contenido |
|---|---|
| `src/data/` | Prompt, lectura de archivos, cálculos y perfiles |
| `src/video/` | Escenas, globos 3D, música y exportación |
| `src/ui/` | Pantallas de la web |
| `pruebas/` | Datos de prueba ficticios y sus resultados esperados |

- El prompt que crea el vídeo está en `PROMPT.md`; la web lo lee de ahí. El que solo pide los textos está en `src/data/prompt.js`.
- Los datos curiosos de ChatGPT siguen el formato que usa [chatgpt-exporter](https://github.com/pionxzh/chatgpt-exporter). Están probados con archivos ficticios, no con una exportación real.
- Si deja de leerse un ZIP, mira `src/data/fieldMap.js`: ni OpenAI ni Anthropic documentan esos campos y pueden cambiar.
- Si algo falla, abre una incidencia con el mensaje de error y tu navegador, **sin pegar tus conversaciones**: las incidencias son públicas.

## Licencia

[MIT](LICENSE). Usa React y Three.js (MIT), Mediabunny (MPL-2.0) y las tipografías Bricolage Grotesque y Source Serif 4 (OFL-1.1).

Proyecto independiente y no oficial, sin relación con OpenAI, Anthropic, Google, Microsoft, Meta ni Spotify. Las marcas son de sus propietarios.
