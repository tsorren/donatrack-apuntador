# El apuntador

Página web estática para que cada integrante grabe, en su casa, su cámara y su voz sobre su tramo de un video ya cronometrado. Muestra la frase que hay que decir en cada momento, la siguiente y cuánto falta, y graba con la cámara y el micrófono del navegador.

Nada se sube a ningún lado: el video de vista previa se abre desde la computadora y la grabación se descarga como archivo.

## Cómo se usa

1. Abrí la página (GitHub Pages o un servidor local; con `file://` no anda `fetch`). Para ir directo a un tramo: `?tramo=<id>`.
2. Elegí tu tramo y, si querés, el video del tramo para verlo mientras hablás.
3. Dale permiso a la cámara y al micrófono, poné la cara adentro del cuadrado y los auriculares.
4. «Ensayar sin grabar» corre el reloj sin grabar; un clic en la línea de tiempo salta a esa frase.
5. «Grabar» cuenta 3, 2, 1 y graba hasta el final del tramo (o hasta «Parar»). Después, «Descargar» guarda `tramo-<id>-<persona>.webm` (o `.mp4` en Safari).

## Cómo actualizar `tramos.json`

Lo genera otro programa; acá solo se reemplaza el archivo y se publica. Formato:

```json
{"titulo": "...", "generado": "AAAA-MM-DD", "palabras_por_seg": 2.3,
 "tramos": [{"id": "t1-x", "persona": "...", "tema": "...", "parte": "...", "largo": 40.0,
   "frases": [{"inicio": 0.0, "dur": 7.5, "dice": "Lo que se lee en voz alta.", "pantalla": "La idea de la banda"}]}]}
```

`inicio` y `dur` van en segundos desde el comienzo del tramo; las frases no se pisan y pueden dejar huecos (silencio). No pongas datos personales: el repo es público.

## Prueba

`node prueba.cjs` levanta un servidor local, abre Chromium con cámara y micrófono falsos y prueba carga, `?tramo=`, ensayo, grabación y descarga. Usa el Playwright de la ruta en `PLAYWRIGHT` (variable de entorno) o la ruta por defecto del script. Deja capturas y la grabación en `salida/`, que no se versiona.
