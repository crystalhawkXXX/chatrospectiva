<h1 align="center">Chatrospectiva</h1>

<p align="center"><strong>Tu 2026 con ChatGPT, Claude o Gemini, en un vídeo con música para tus historias.</strong><br>
Gratis, sin registro y sin instalar nada.</p>

<p align="center"><a href="PROMPT.md"><strong>Copiar el prompt</strong></a> · <a href="https://crystalhawkxxx.github.io/chatrospectiva/">Abrir la web</a> · <a href="README.en.md">English</a></p>

<p align="center">
  <img src="docs/ejemplo-chat.gif" width="250" alt="Vídeo de ejemplo creado con el prompt, con datos inventados: portada, temas, palabra, momento, perfil, reto y resumen">
</p>

<p align="center"><sub>Ejemplo con datos inventados. El vídeo real lleva música y va a 30 fps.</sub></p>

## Hazlo en ChatGPT o Claude

1. Abre [**el prompt**](PROMPT.md) y pulsa el botón de copiar del recuadro.
2. Pégalo en un chat nuevo de ChatGPT o Claude, también desde el móvil.
3. Espera unos minutos y descarga el vídeo que te da en el propio chat.

¿Quieres cambiar algo? Pídeselo: «cambia mi perfil por otro más gracioso».

El prompt está pensado para las cuentas gratuitas. Necesitas:

- **ChatGPT:** la memoria activada. El plan gratis tiene un límite de uso de sus herramientas, así que puede pedirte que esperes.
- **Claude:** la memoria y la creación de archivos activadas en Ajustes. Vienen así de serie.

Si la IA no recuerda nada de ti, te hará unas preguntas y creará el vídeo con tus respuestas.

## Si tu IA no puede crear el vídeo

Ocurre si llegas al límite gratis o si usas Gemini o Copilot. En ese caso la IA solo escribe los textos y **la web crea el vídeo en tu móvil**, con fondos 3D:

1. Abre la web, elige tu IA y copia el prompt.
2. Pega la respuesta de la IA en la web y pulsa «Crear mi vídeo».
3. Corrige lo que quieras y pulsa «Descargar historia» o «Compartir».

<p align="center">
  <img src="docs/ejemplo.gif" width="230" alt="Vídeo de ejemplo creado con la web, con fondos 3D y datos inventados">
  &nbsp;&nbsp;
  <img src="docs/movil.png" width="189" alt="La web en un móvil">
</p>

## Las tres formas de hacerlo

| | En el chat | En la web, con un prompt | En la web, con tus datos de Claude |
|---|---|---|---|
| **Para quién** | Lo más fácil | Gemini, Copilot o sin límite gratis | Quien quiera cifras exactas |
| **Quién crea el vídeo** | ChatGPT o Claude | Tu navegador | Tu navegador |
| **Qué muestra** | Temas, palabra, momento, perfil y reto | Lo mismo, con fondos 3D | Mensajes, días activos, racha, hora favorita… |
| **De dónde sale** | De lo que la IA recuerda | De lo que la IA recuerda | De contar tus mensajes |

Lo que recuerda una IA puede tener errores. Por eso el prompt no pide cifras: no puede contar tus chats y se las inventaría.

## Cómo funciona por dentro

**En el chat:** el prompt incluye un programa corto en Python. La IA rellena tus textos, lo ejecuta en su propio entorno y te entrega un MP4 de menos de 30 segundos. No tienes que ver ni tocar el código.

**En la web:**

```mermaid
flowchart LR
  A[Respuesta de tu IA] --> C[Resumen que puedes corregir]
  B[ZIP de Claude] --> C
  C --> D[Escenas 3D, texto y música]
  D --> E[Vídeo MP4]
```

Todos estos pasos ocurren en tu navegador:

- **Lectura:** la respuesta o el ZIP se leen en tu dispositivo. Los archivos grandes se procesan por partes para no bloquear la página.
- **Imagen:** cada fotograma se dibuja con Three.js y canvas. La vista previa y el vídeo usan el mismo código.
- **Música:** se compone por código, a 128 pulsaciones por minuto, y cada escena entra a compás.
- **Vídeo:** el navegador lo codifica fotograma a fotograma y comprueba que esté completo antes de descargarlo.

El resultado es un MP4 vertical de 1080 × 1920, con H.264 y AAC, de menos de 60 segundos. El texto queda dentro de las zonas seguras de Instagram.

## Privacidad

- Este proyecto no tiene servidor, cuentas, cookies ni analíticas.
- La web publicada bloquea las conexiones a otros sitios con una política de seguridad (CSP).
- El prompt sí lo lee la IA en la que lo pegas, con las condiciones de ese servicio.
- El prompt pide que no salgan nombres ni temas íntimos, pero **revisa el vídeo antes de publicarlo**.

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

Si has abierto la web desde Instagram o TikTok, usa «Abrir en el navegador». Funciona mejor en Chrome, Edge o Safari actualizados. Si tu navegador solo ofrece WebM, la web explica cómo convertirlo a MP4.
</details>

<details>
<summary><strong>¿Cómo consigo el ZIP de Claude?</strong></summary>

Desde el ordenador, entra en claude.ai y ve a Settings > Privacy > Export data. El enlace llega por correo y caduca a las 24 horas.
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
| `src/video/` | Escenas, fondos 3D, música y exportación |
| `src/ui/` | Pantallas de la web |
| `pruebas/` | Datos de prueba ficticios y sus resultados esperados |

- El prompt que crea el vídeo está en `PROMPT.md`; la web lo lee de ahí. El que solo pide los textos está en `src/data/prompt.js`.
- Si deja de leerse el ZIP de Claude, mira `src/data/fieldMap.js`: Anthropic no documenta esos campos y pueden cambiar.
- Si algo falla, abre una incidencia con el mensaje de error y tu navegador, **sin pegar tus conversaciones**.

## Licencia

[MIT](LICENSE). Usa React y Three.js (MIT), Mediabunny (MPL-2.0) y la tipografía Bricolage Grotesque (OFL-1.1).

Proyecto independiente y no oficial, sin relación con OpenAI, Anthropic, Google, Microsoft, Meta ni Spotify. Las marcas son de sus propietarios.
