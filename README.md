<h1 align="center">Chatrospectiva</h1>

<p align="center"><strong>Tu 2026 con ChatGPT, Claude o Gemini, en un vídeo con música para tus historias.</strong><br>
Gratis, sin registro y sin instalar nada.</p>

<p align="center"><a href="https://crystalhawkxxx.github.io/chatrospectiva/"><strong>Abrir la web</strong></a> · <a href="README.en.md">English</a></p>

<p align="center">
  <img src="docs/ejemplo.gif" width="270" alt="Vídeo de ejemplo con datos inventados: portada, temas, palabra del año, momento, perfil, reto y resumen">
  &nbsp;&nbsp;
  <img src="docs/movil.png" width="222" alt="La web en un móvil, con los pasos para copiar el prompt y pegar la respuesta">
</p>

<p align="center"><sub>El ejemplo usa datos inventados. El vídeo real lleva música y va a 30 fps.</sub></p>

## Cómo se usa

1. **Copia el prompt.** Abre la web en el móvil o el ordenador, elige tu IA y pulsa «Copiar prompt».
2. **Pégalo en tu IA.** Hazlo en un chat nuevo y normal, no temporal. Cuando conteste, copia toda la respuesta.
3. **Crea el vídeo.** Pega la respuesta en la web y pulsa «Crear mi vídeo».
4. **Revísalo y compártelo.** Corrige o borra lo que quieras y pulsa «Descargar historia». En el móvil también aparece «Compartir».

## Qué sale en el vídeo

| | Con un prompt | Con tus datos de Claude |
|---|---|---|
| **Para quién** | Cualquiera, desde el móvil | Quien quiera cifras exactas |
| **Qué necesitas** | ChatGPT, Claude, Gemini o Copilot con la memoria activada | El ZIP de tu exportación de claude.ai |
| **Qué muestra** | Temas, palabra y momento del año, perfil y reto para 2027 | Mensajes, días activos, racha, hora favorita, conversación más larga, temas y perfil |
| **De dónde sale** | De lo que la IA recuerda: puede equivocarse | De contar tus mensajes |

El prompt no pide cifras a propósito. Una IA recuerda detalles de tus chats, pero no puede contarlos y se las inventaría.

## Cómo funciona por dentro

```mermaid
flowchart LR
  A[Respuesta de tu IA] --> C[Resumen que puedes corregir]
  B[ZIP de Claude] --> C
  C --> D[Escenas 3D, texto y música]
  D --> E[Vídeo MP4]
```

Todos los pasos ocurren en tu navegador:

- **Lectura:** la respuesta o el ZIP se leen en tu dispositivo. Los archivos grandes se procesan por partes para no bloquear la página.
- **Imagen:** cada fotograma se dibuja con Three.js y canvas. La vista previa y el vídeo usan el mismo código.
- **Música:** se compone por código, a 128 pulsaciones por minuto, y cada escena entra a compás.
- **Vídeo:** el navegador lo codifica fotograma a fotograma y comprueba que esté completo antes de descargarlo.

El resultado es un MP4 vertical de 1080 × 1920, con H.264 y AAC, de menos de 60 segundos. El texto queda dentro de las zonas seguras de Instagram.

## Privacidad

- No hay servidor, cuentas, cookies ni analíticas.
- La web publicada bloquea las conexiones a otros sitios con una política de seguridad (CSP).
- El prompt sí lo lee la IA en la que lo pegas, con las condiciones de ese servicio.
- El prompt pide que no salgan nombres ni temas íntimos, pero **revisa el vídeo antes de publicarlo**.

## Preguntas frecuentes

<details>
<summary><strong>Mi IA dice que no puede ver mis chats</strong></summary>

Activa la memoria o el historial de chats en sus ajustes y prueba en un chat normal. Si tu cuenta no lo incluye, pulsa «Prefiero rellenarlo a mano».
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

- Para cambiar el prompt, edita `src/data/prompt.js`.
- Si deja de leerse el ZIP de Claude, mira `src/data/fieldMap.js`: Anthropic no documenta esos campos y pueden cambiar.
- Si algo falla, abre una incidencia con el mensaje de error y tu navegador, **sin pegar tus conversaciones**.

## Licencia

[MIT](LICENSE). Usa React y Three.js (MIT), Mediabunny (MPL-2.0) y la tipografía Bricolage Grotesque (OFL-1.1).

Proyecto independiente y no oficial, sin relación con OpenAI, Anthropic, Google, Microsoft, Meta ni Spotify. Las marcas son de sus propietarios.
