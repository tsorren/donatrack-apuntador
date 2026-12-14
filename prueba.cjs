// Prueba del apuntador con Playwright y cámara/micrófono falsos de Chromium.
// Uso: node prueba.cjs   (sale con 0 si todo pasa). Deja capturas y la grabación en salida/.
const PLAYWRIGHT = process.env.PLAYWRIGHT || 'C:/IdeaProjects/DonaTrack-TP-DDS/.claude/worktrees/video-final/scripts/video/node_modules/playwright';
const { chromium } = require(PLAYWRIGHT);
const http = require('http'), fs = require('fs'), path = require('path');

const raiz = __dirname, salida = path.join(raiz, 'salida');
fs.mkdirSync(salida, { recursive: true });
const tipos = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const servidor = http.createServer((req, res) => {
  let archivo = path.join(raiz, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (archivo.endsWith(path.sep)) archivo = path.join(archivo, 'index.html');
  if (!archivo.startsWith(raiz)) return res.writeHead(403).end();
  fs.readFile(archivo, (e, d) => e ? res.writeHead(404).end()
    : res.writeHead(200, { 'content-type': tipos[path.extname(archivo)] || 'application/octet-stream' }).end(d));
});

const fallas = [];
const ok = (cond, msg) => { console.log((cond ? 'OK    ' : 'FALLA ') + msg); if (!cond) fallas.push(msg); };

// Nada se superpone: los bloques principales no se cruzan y no hay scroll horizontal.
const revisarLayout = page => page.evaluate(() => {
  const ids = ['pantalla-box', 'apuntador', 'linea', 'cam-box', 'nivel'];
  const r = Object.fromEntries(ids.map(id => [id, document.getElementById(id).getBoundingClientRect()]));
  const cruces = [];
  for (const a of ids) for (const b of ids) if (a < b) {
    const A = r[a], B = r[b];
    if (A.left < B.right && B.left < A.right && A.top < B.bottom && B.top < A.bottom) cruces.push(a + '×' + b);
  }
  return { cruces, ancho: document.documentElement.scrollWidth, vista: innerWidth };
});

(async () => {
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${servidor.address().port}/`;
  const navegador = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const page = await contexto.newPage();
  const errores = [];
  page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  page.on('pageerror', e => errores.push(e.message));

  try {
    // 1. ?tramo= preselecciona (con el segundo tramo, para que pruebe algo)
    const datos = JSON.parse(fs.readFileSync(path.join(raiz, 'tramos.json'), 'utf8'));
    const t2 = datos.tramos[1];
    await page.goto(url + '?tramo=' + t2.id);
    await page.waitForFunction(() => document.querySelector('#tramo').options.length > 0);
    ok(await page.inputValue('#tramo') === t2.id, `?tramo=${t2.id} preselecciona el segundo tramo`);
    await page.waitForFunction(() => !document.querySelector('#grabar').disabled, null, { timeout: 10000 });
    ok(true, 'cámara y micrófono falsos abiertos (Grabar habilitado)');
    ok(await page.textContent('#pantalla') === t2.frases[0].pantalla, 'sin video se muestra el texto «pantalla» de la frase');

    // 2. Ensayar avanza las frases y la línea de tiempo salta
    const antes = await page.textContent('#actual');
    await page.click('#ensayar');
    await page.waitForTimeout((t2.frases[1].inicio + 0.6) * 1000);
    const despues = await page.textContent('#actual');
    ok(antes === t2.frases[0].dice && despues === t2.frases[1].dice, 'Ensayar pasa de la frase 1 a la 2');
    ok(/faltan \d+ s/.test(await page.textContent('#faltan')), 'contador «faltan X s» visible');
    await page.click('#linea button:nth-of-type(4)');
    await page.waitForTimeout(300);
    ok(await page.textContent('#actual') === t2.frases[3].dice, 'clic en la línea de tiempo salta a la frase 4');

    // 3. Capturas durante el ensayo, a 1280×800 y 1024×768
    for (const [w, h] of [[1280, 800], [1024, 768]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(400);
      const archivo = path.join(salida, `captura-${w}x${h}.png`);
      await page.screenshot({ path: archivo });
      const l = await revisarLayout(page);
      ok(l.cruces.length === 0 && l.ancho <= l.vista, `layout ${w}×${h} sin cruces ni scroll horizontal ${JSON.stringify(l)} → ${archivo}`);
    }
    await page.click('#parar');
    await page.setViewportSize({ width: 1280, height: 800 });

    // 4. Grabar un tramo corto (6 s) y descargar el .webm
    const corto = { titulo: 'prueba', generado: '2026-12-14', palabras_por_seg: 2.3, tramos: [{
      id: 'corto', persona: 'Prueba', tema: 'Grabación corta', parte: 'Prueba', largo: 6,
      frases: [
        { inicio: 0, dur: 2, dice: 'Primera frase corta.', pantalla: 'Uno' },
        { inicio: 2.5, dur: 1.5, dice: 'Segunda frase.', pantalla: 'Dos' },
        { inicio: 4.5, dur: 1.5, dice: 'Tercera frase.', pantalla: 'Tres' },
      ] }] };
    await page.route('**/tramos.json', r => r.fulfill({ json: corto }));
    await page.goto(url + '?tramo=corto');
    await page.waitForFunction(() => !document.querySelector('#grabar').disabled, null, { timeout: 10000 });
    await page.click('#grabar');
    ok(await page.textContent('#cuenta') === '3', 'cuenta regresiva arranca en 3');
    await page.waitForSelector('#grabando:not([hidden])', { timeout: 5000 });
    ok(true, '«● grabando» visible después de la cuenta');
    await page.waitForSelector('#descargar:not([hidden])', { timeout: 15000 });
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#descargar')]);
    const destino = path.join(salida, descarga.suggestedFilename());
    await descarga.saveAs(destino);
    const bytes = fs.statSync(destino).size;
    ok(descarga.suggestedFilename() === 'tramo-corto-Prueba.webm', 'nombre de la descarga: ' + descarga.suggestedFilename());
    ok(bytes > 10 * 1024, `grabación de ${bytes} bytes (> 10 KB) → ${destino}`);
    ok(!(await page.isHidden('#otra')), '«Grabar de nuevo» visible al terminar');

    // 5. Vista previa con un video local: se usa la grabación recién hecha
    await page.setInputFiles('#archivo', destino);
    ok(await page.isVisible('#previa') && await page.isHidden('#pantalla'), 'con video elegido se ve el video y no el texto');

    // 6. El video sigue al reloj al ensayar
    await page.reload();
    await page.setInputFiles('#archivo', destino);
    await page.click('#ensayar');
    await page.waitForTimeout(1500);
    const v = await page.evaluate(() => ({ pausado: previa.paused, t: previa.currentTime }));
    ok(!v.pausado && v.t > 1 && v.t < 2, `al ensayar el video corre con el reloj ${JSON.stringify(v)}`);
    await page.locator('#cam-box').screenshot({ path: path.join(salida, 'camara.png') });

    ok(errores.length === 0, 'sin errores de consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
  } catch (e) {
    ok(false, 'excepción: ' + e.message);
  } finally {
    await navegador.close();
    servidor.close();
  }
  console.log(fallas.length ? `\n${fallas.length} falla(s)` : '\nTodo OK');
  process.exit(fallas.length ? 1 : 0);
})();
