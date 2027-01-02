# Resumen deportivo

El resumen anual de tus datos de Garmin Connect, contado por dos atletas en 3D que hacen cada deporte que has hecho tú. Arrastras el ZIP de «Exportar tus datos» y ves tus entrenos, tus récords y tu salud.

**[Abrir el panel](https://alejandroburdio.github.io/resumen-deportivo/)**. Si aún no tienes tu exportación, pulsa «Ver demo».

Proyecto independiente, no afiliado a Garmin.

## Privacidad

- El ZIP se lee en tu navegador y nunca se sube. No hay servidor, cuentas, analítica ni cookies.
- La política de seguridad de la página (`connect-src 'self'`) impide que el código, incluido el worker que lee tus datos, se conecte a otros dominios.
- Los filtros se guardan en la parte de la URL que va detrás de `#`, que el navegador no envía al servidor. Ten en cuenta que, si compartes el enlace, compartes también el texto que hayas buscado.
- Guardar los datos en el navegador es opcional y está desactivado. «Borrar mis datos» elimina lo guardado. Aparte, se recuerdan el tema, quién sale en las escenas y si se mueve.
- El recorrido se dibuja sin mapa de fondo, para no pedir a nadie los mapas de tu zona.
- La web está alojada en GitHub Pages: GitHub recibe las visitas a la página, como cualquier alojamiento, pero no tus datos.

## Cómo pedir tu exportación

1. Entra en la [gestión de datos de tu cuenta de Garmin](https://www.garmin.com/account/datamanagement/).
2. Elige «Exportar tus datos» y confirma la solicitud.
3. Espera el correo con el enlace de descarga. Puede tardar varios días.
4. Arrastra el ZIP al panel, sin descomprimirlo.

## Qué incluye

- **Resumen:** una escena por deporte, con alguien haciéndolo y tu año debajo para recorrerlo día a día. Lo que has andado se convierte en una sierra. Al final, una esfera con todos los días, los totales y la comparación con el año anterior.
- **Fuerza y HIIT:** cada uno por separado, con un disco por entreno, apilados por meses. El color dice cómo fue según tu pulso; puedes ver solo un tipo o tocar un disco para ver ese entreno.
- **Tu año:** un vídeo con esas mismas figuras que puedes ver, personalizar y descargar en vertical, cuadrado u horizontal, o guardar como imagen.
- **Gráficas y récords:** evolución por meses y por días, total acumulado, reparto por deporte, horarios, progreso y logros.
- **Rutas:** un mural con la forma de todos tus recorridos.
- **Actividades:** tabla ordenable, exportación a CSV y ficha con recorrido, pulso, ritmo, altitud, zonas y vueltas. En «Ejercicios», los que reconoció el reloj, con alguien haciéndolos y los entrenos en los que salen.
- **Salud:** sueño, pulso en reposo, estrés, Body Battery, HRV y pasos. El sueño se puede ver por noches, semanas o meses, con fases, horario, puntuación y despertares, y separar las noches de fin de semana o las de después de entrenar.

Cada página tiene solo los filtros que le sirven: todas, el año; Resumen y Salud, también las fechas; Tu año, el deporte; Gráficas, Récords y Rutas, fechas y deporte; Actividades, además distancia, duración, pulso y texto.

## Desarrollo

Necesitas Node 22.18 o posterior.

```bash
npm install
npm run dev
```

| Orden | Qué hace |
| --- | --- |
| `npm run build` | Compila en `dist/` y genera la exportación de ejemplo |
| `npm run lint` y `npm run typecheck` | Revisan el código |
| `npm test` | Tests unitarios y de importación |
| `npm run e2e` | Pruebas de navegador en Chromium |
| `npm run e2e:todos` | Las mismas en Chromium, Firefox y WebKit |
| `npm run privacidad` | Falla si git sigue algún ZIP, FIT u otro fichero personal |

Antes de la primera prueba de navegador, ejecuta `npx playwright install`.

### Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/datos/` | Lectura del ZIP y de los FIT, conversión de unidades y worker |
| `src/calculo/` | Totales, récords, series y tablas, sin interfaz |
| `src/figuras/` | Atletas en 3D, sus movimientos y los decorados |
| `src/video/` | Guion, dibujo y exportación del vídeo |
| `src/estado/` | Filtros y URL |
| `src/ui/` y `src/vistas/` | Componentes y pantallas |
| `demo/` | Generador de un año inventado con el formato de Garmin |
| `tests/` y `e2e/` | Pruebas de integración y de navegador |

La demo no está en el repositorio: se genera al compilar y pasa por el mismo parser que un ZIP real.

### Figuras

`src/figuras/teatro.ts` dibuja todas las escenas con un solo contexto WebGL y copia cada imagen al lienzo que la pide, sea una página o un fotograma del vídeo. Las figuras se descargan aparte; sin WebGL 2 la web funciona igual, sin ellas.

`src/calculo/reparto.ts` decide qué movimiento sale con cada tipo de actividad y con cada ejercicio. Si no hay uno propio, sale el más parecido y se dice; si no se parece a ninguno, la figura mira el reloj. Para añadir un deporte basta con una línea ahí.

Por defecto sale el chico o la chica según el sexo del perfil de Garmin (`user_profile.json`). Ese dato no se guarda; si falta, salen los dos. Se puede cambiar en Ajustes.

### Estudio de los entrenos de gimnasio

Garmin no exporta si un entreno fue AMRAP, EMOM o por tiempo. `src/calculo/wod.ts` clasifica los HIIT por la forma del pulso: de un tirón, por rondas, en series cortas o suave. En fuerza la forma casi siempre es la misma, así que los separa por lo que sube: muy duro, duro, medio o con calma. Es una lectura del pulso, no un dato del reloj, y la web lo dice.

### Vídeo

`src/video/guion.ts` decide las escenas a partir de los datos, `dibuja.ts` pinta cualquier instante en un canvas y `exporta.ts` lo codifica con WebCodecs en el propio navegador. Sale en MP4 (H.264) si el navegador puede crearlo y, si no, en WebM. No lleva sonido.

La idea de una composición que se puede colocar en cualquier fotograma es la de [HyperFrames](https://github.com/heygen-com/hyperframes). No se usa directamente porque necesita Node y FFmpeg, y aquí el vídeo debe crearse sin servidor.

### Unidades

Garmin no documenta las unidades de `summarizedActivities`. Las conversiones están en `src/datos/unidades.ts`:

| Campo | Conversión |
| --- | --- |
| `distance`, `elevationGain`, `elevationLoss` | cm → m, ÷ 100 |
| `duration`, `movingDuration`, `elapsedDuration` | ms → s, ÷ 1000 |
| `avgSpeed`, `maxSpeed` | × 10 → m/s |
| `calories` | kJ → kcal, ÷ 4,19 |

Al importar se comprueba que la distancia y la duración cuadren con la velocidad media. Si no cuadran, el panel avisa.

### Datos reales

No subas nunca datos reales. `.gitignore` excluye los ZIP, los FIT, `DI_CONNECT/`, `datos-privados/` y `.env*`. Si necesitas probar con una exportación tuya, déjala en `datos-privados/`.

## Despliegue

Cada cambio en `main` pasa lint, tipos, tests y pruebas de navegador. Si todo va bien, `.github/workflows/publicar.yml` lo publica en GitHub Pages. En **Settings → Pages**, el origen debe ser **GitHub Actions**.

La web se sirve desde una subruta, `/resumen-deportivo/`. La fija la variable `BASE_PATH`, que el workflow toma del nombre del repositorio.

### Usar un dominio propio

Todavía no está configurado. Estos son los pasos, con `deporte.ejemplo.com` como ejemplo:

1. **Verifica el dominio.** En los ajustes de tu cuenta de GitHub, entra en **Pages → Add a domain** y crea el registro TXT que te indique. Evita que otra persona pueda usarlo en su propio repositorio.
2. **Indica el dominio.** En el repositorio, ve a **Settings → Pages → Custom domain**, escríbelo y guarda. Al publicar con GitHub Actions no hace falta un fichero `CNAME`: GitHub lo ignora y usa este ajuste.
3. **Configura el DNS** con tu proveedor:
   - Para un subdominio, un registro `CNAME` de `deporte` a `alejandroburdio.github.io`, sin el nombre del repositorio.
   - Para el dominio raíz (`ejemplo.com`), registros `A` a `185.199.108.153`, `185.199.109.153`, `185.199.110.153` y `185.199.111.153`. Comprueba antes que siguen vigentes en la [documentación de GitHub](https://docs.github.com/es/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).
4. **Cambia el `base`.** El dominio propio sirve la web desde la raíz. En `.github/workflows/publicar.yml`, pon `BASE_PATH: /` y sube el cambio. Sin este paso la página se verá en blanco.
5. **Activa HTTPS.** Cuando GitHub haya emitido el certificado, marca **Enforce HTTPS** en **Settings → Pages**. Puede tardar hasta 24 horas.

Los datos que alguien haya guardado en su navegador pertenecen a la dirección antigua: en la nueva tendrá que volver a abrir su ZIP.

## Licencias

El código de este repositorio no tiene todavía una licencia de uso.

Los atletas y parte de sus movimientos parten de los modelos de [Quaternius](https://quaternius.com) (CC0, dominio público), adaptados para esta web.

Librerías incluidas en la web: React (MIT), three.js (MIT), Apache ECharts (Apache 2.0), zip.js (BSD de 3 cláusulas), Dexie (Apache 2.0), Mediabunny (MPL 2.0) y la tipografía Archivo (OFL 1.1). Los ficheros FIT se leen con el [SDK de FIT para JavaScript](https://github.com/garmin/fit-javascript-sdk), sujeto a la licencia del protocolo FIT de Garmin, que no es de código abierto.
