# Seguridad

## Cómo avisar de un fallo de seguridad

Si encuentras un fallo que pueda poner en riesgo los datos de alguien, **no abras una incidencia pública**. Usa el aviso privado de GitHub: pestaña «Security» del repositorio y botón «Report a vulnerability». Solo lo ve quien mantiene el proyecto.

Cuenta qué has hecho, qué ha pasado y con qué navegador. No adjuntes conversaciones reales: basta un archivo inventado que provoque el fallo.

## Qué protege el proyecto

- No hay servidor, cuentas ni cookies. Tus archivos se leen en tu navegador y no se envían a ningún sitio.
- La web publicada bloquea las conexiones a otros sitios con una política de seguridad de contenido (CSP), también en la parte que lee tus archivos.
- Los títulos y los mensajes se tratan como texto, nunca como HTML ni como código.
- Del índice de Claude solo se aceptan enlaces de descarga de `https://claude.ai/export/`.
- Hay topes de tamaño, de número de archivos y de mensajes: un archivo preparado para agotar la memoria del navegador se rechaza con un aviso.
- La web no guarda nada entre visitas: al cerrar la pestaña se pierde todo.

## Qué queda fuera

- La IA en la que pegas el prompt lee tu petición con las condiciones de ese servicio.
- Una copia de esta web alojada por otra persona puede llevar otro código. La dirección original es <https://crystalhawkxxx.github.io/chatrospectiva/>.
- Quien use tu navegador o tu dispositivo puede ver lo mismo que tú.

## Versiones

Solo se corrige la última versión publicada.

---

**In English:** please report security issues privately through GitHub (Security tab, “Report a vulnerability”), not in a public issue. Do not attach real conversations; a made-up file that triggers the problem is enough. Only the latest published version is supported.
