**🌍 Idioma:** [English](README.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · **Español** · [Polski](README.pl.md)

---

# SkyCheck — Verificación de vuelo de drones (DE · FR · AT · CH · ES · DK · IE · NL · PT · LU · NO · EE · SE · BE)

**SkyCheck** es una aplicación web monopágina gratuita para verificar rápidamente, antes del despegue, las condiciones de un vuelo de drone. La app agrega datos en tiempo real de varias fuentes oficiales y ofrece una recomendación de vuelo inmediata. Nuestros casos de uso: topografía, inspección, vídeos corporativos, producciones de TV y cine, así como formación para la licencia de drone A2/STS en [www.multikopterschule.de](https://www.multikopterschule.de).

> 🔒 **Privacidad ante todo · se ejecuta en el navegador · nada que instalar.**
> SkyCheck no recopila ningún dato, no realiza ningún rastreo y no necesita cuenta ni registro — no puede espiarte porque no hay ningún backend que almacene nada. Todo se ejecuta directamente en tu navegador; los datos que ves se cargan en directo y desaparecen en el momento en que cierras la pestaña. Tampoco hay nada que instalar: «añadirla a la pantalla de inicio» (como PWA) simplemente crea un acceso directo que abre esta página web — en esencia, un marcador con un icono. No se descarga ningún paquete de app, no se conceden permisos y no se ejecuta ningún proceso en segundo plano.

La meteorología, el tráfico aéreo, METAR/TAF, el índice Kp y la geocodificación son idénticos en todas partes; solo la **fuente de geozonas** es específica de cada país y se selecciona automáticamente a partir del nombre de host.

## 🌐 Sitios en vivo

| País | App en vivo | Fuente de geozonas |
|---|---|---|
| 🇩🇪 **Alemania** | [skycheck-de.netlify.app](https://skycheck-de.netlify.app/) | DiPUL WMS — `uas-betrieb.de` |
| 🇫🇷 **Francia** | [skycheck-fr.netlify.app](https://skycheck-fr.netlify.app/) | Conjunto de datos ED-269 (zonas UAS francesas) |
| 🇦🇹 **Austria** | [skycheck-at.netlify.app](https://skycheck-at.netlify.app/) | Austro Control ED-269 — actualizado automáticamente cada mes |
| 🇨🇭 **Suiza** | [skycheck-ch.netlify.app](https://skycheck-ch.netlify.app/) | BAZL / geo.admin.ch — WMS + API Identify |
| 🇪🇸 **España** | [skycheck-es.netlify.app](https://skycheck-es.netlify.app/) | EASA Common Repository (vectorial) **o** ENAIRE servAIS (WMS) — conmutable en la pantalla de inicio, EASA por defecto |
| 🇩🇰 **Dinamarca** | [skycheck-dk.netlify.app](https://skycheck-dk.netlify.app/) | Trafikstyrelsen — ArcGIS FeatureServer (vectorial) |
| 🇮🇪 **Irlanda** | [skycheck-ie.netlify.app](https://skycheck-ie.netlify.app/) | EASA Common Repository — ArcGIS (vectorial, preliminar) |
| 🇳🇱 **Países Bajos** | [skycheck-nl.netlify.app](https://skycheck-nl.netlify.app/) | Ministerie van Infrastructuur en Waterstaat — fichero ED-318 oficial como snapshot (actualizado semanalmente; CC0) |
| 🇵🇹 **Portugal** | [skycheck-pt.netlify.app](https://skycheck-pt.netlify.app/) | EASA Common Repository — ArcGIS (vectorial) |
| 🇱🇺 **Luxemburgo** | [skycheck-lu.netlify.app](https://skycheck-lu.netlify.app/) | DAC Luxemburgo — snapshot ED-269 (actualizado semanalmente) |
| 🇳🇴 **Noruega** | [skycheck-no.netlify.app](https://skycheck-no.netlify.app/) | Luftfartstilsynet / dronesoner.no — snapshot ED-269 (actualizado semanalmente); zonas NOTAM al pulsar |
| 🇪🇪 **Estonia** | [skycheck-ee.netlify.app](https://skycheck-ee.netlify.app/) | EANS (utm.eans.ee) — snapshot ED-269 (actualizado semanalmente); las zonas temporales pueden tener hasta 7 días |
| 🇸🇪 **Suecia** | [skycheck-se.netlify.app](https://skycheck-se.netlify.app/) | LFV / Transportstyrelsen (daim.lfv.se, CC BY 4.0) — snapshot ED-269 (actualizado semanalmente); áreas NOTAM y AIP SUP al hacer clic |
| 🇧🇪 **Bélgica** | [skycheck-be.netlify.app](https://skycheck-be.netlify.app/) | BCAA / skeyes Droneguide (map.droneguide.be) — snapshot ED-269 (actualizado semanalmente); zonas NOTAM y zonas de prohibición temporales al hacer clic; aviso de la BCAA siempre visible bajo la lista de zonas |

> Los catorce son el **mismo** despliegue de `skycheck.html` de este repositorio, cada uno servido en su propio sitio Netlify. Detección de país: nombre de host (`skycheck-<xx>.netlify.app`) o el parámetro URL `?country=de|fr|at|ch|es|dk|ie|nl|pt|lu|no|ee|se|be`. Por defecto: `de`. Cada variante de país también preajusta el **idioma de la interfaz**, una **sugerencia de búsqueda con un monumento de la capital** y la **búsqueda de direcciones acotada al país**.

📦 **Versión actual:** v26.12.120.0

---

## Funciones

| Área | Detalles |
|---|---|
| **Recomendación de vuelo** | Sistema de semáforo (Go / Aviso / No-Go) basado en viento, ráfagas, precipitaciones e índice Kp |
| **Meteorología** | Ráfagas, velocidad y dirección del viento, temperatura, punto de rocío, visibilidad, nubosidad, precipitación — datos DWD vía BrightSky |
| **METAR / TAF** | Datos meteorológicos aeronáuticos en tiempo real de aeródromos cercanos (NOAA Aviation Weather Center), con indicador de categoría de vuelo VFR / MVFR / IFR / LIFR |
| **Perfil de viento** | Extrapolación de la velocidad del viento por altitud (10 / 60 / 120 / 150 m AGL) mediante ley de potencia |
| **Índice Kp** | Valor Kp actual de NOAA + gráfico de barras Hp30 de GFZ Potsdam (últimas 4 × 30 min + previsión) |
| **Tráfico aéreo** | Movimientos ADS-B en tiempo real en el entorno con colores de altitud e iconos de radar (adsb.lol, reserva adsb.fi) |
| **Vista de alarma de aeronaves** | Mapa a pantalla completa con alarma acústica de aeronaves: avisa de aeronaves aproximándose dentro de un radio configurable |
| **Mapa de espacio aéreo** | Geozonas de drones específicas de cada país (DE: DiPUL · FR/AT: ED-269 · CH: geo.admin.ch · ES: ENAIRE · DK/IE: ArcGIS) — zonas de exclusión, zonas de control, reservas naturales; radio de búsqueda conmutable entre 5 m y 100 m |
| **Previsión 48 h** | Previsión meteorológica horaria a 2 días (desplazable, semáforo de vuelo de drone por hora) |
| **Resumen de 5 días** | Vista diaria con temperaturas mín/máx, viento y evaluación tricolor |
| **Avisos y advertencias** | Advertencias contextuales (interferencia GPS con Kp alto, tráfico aéreo elevado, motivo de no-fly) |
| **5 idiomas** | Alemán, inglés, francés, español, polaco — conmutables en la página de inicio |
| **PWA** | Instalable como app web (banner de instalación con margen de 30 días), funciona sin conexión para contenido estático |

---

## Tecnología

- **HTML/JS/CSS en un único archivo** — sin herramientas de build, sin dependencias, sin framework
- **Leaflet.js** para el mapa interactivo
- **Service Worker** (`sw.js`) + **Web App Manifest** (`manifest.json`) para soporte PWA
- **Netlify** para alojamiento y funciones serverless (proxys CORS)

---

## Fuentes de datos

| Fuente | Datos | CORS |
|---|---|---|
| [DWD BrightSky](https://brightsky.dev/) | Datos meteorológicos (por hora, 7 días) | ✅ |
| [NOAA Aviation Weather Center](https://aviationweather.gov/) | METAR / TAF | ❌ → Netlify Function `awc.js` |
| [GFZ Potsdam](https://kp.gfz.de/) | Índice Kp, Hp30 (resolución 30 min) | ❌ → Netlify Function `gfz.js` |
| [NOAA SWPC](https://www.swpc.noaa.gov/) | Respaldo de índice Kp | ✅ |
| [adsb.lol](https://adsb.lol/) / [adsb.fi](https://adsb.fi/) | Movimientos de vuelo ADS-B | ❌ → Netlify Function `adsb.js` |
| [Photon (Komoot)](https://photon.komoot.io/) | Geocodificación / búsqueda de lugares | ✅ |
| [Nominatim (OSM)](https://nominatim.openstreetmap.org/) | Geocodificación de reserva si Photon falla (solo al pulsar «Comprobar», nunca para sugerencias) | ✅ |
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | Búsqueda de localidades (con punto central): ir al centro de una localidad cuando no se encuentra una dirección | ✅ |
| [Windy.com](https://www.windy.com/) | Enlace externo para vista detallada de nubes | — |
| **Geozonas 🇩🇪** [DiPUL / uas-betrieb.de](https://uas-betrieb.de/) | Zonas de espacio aéreo para drones (WMS + GetFeatureInfo) | ✅ |
| **Geozonas 🇫🇷** Conjunto de datos ED-269 | Zonas UAS francesas (`data/uas-zones-fr.json`) | vía `zones-fr.js` |
| **Geozonas 🇦🇹** [Austro Control / dronespace.at](https://www.dronespace.at/) | Zonas UAS austriacas, ED-269 (`data/uas-zones-at.json`) | vía `zones-at.js` |
| **Geozonas 🇨🇭** [BAZL / geo.admin.ch](https://www.geo.admin.ch/) | Zonas UAS suizas `ch.bazl.einschraenkungen-drohnen` (WMS + Identify) | ✅ |
| **Geozonas 🇪🇸** [ENAIRE servAIS](https://www.enaire.es/) / [EASA Common Repository](https://www.easa.europa.eu/) | Zonas UAS españolas — ENAIRE `SRV_UAS_ZG_V0` (WMS + ArcGIS Identify) **o** EASA `geozone_EASA` (vectorial ArcGIS, basado en el área visible); conmutable, EASA por defecto | ✅ |
| **Geozonas 🇩🇰** [Trafikstyrelsen](https://www.droneregler.dk/) | Zonas UAS danesas (ArcGIS FeatureServer, GeoJSON) | ✅ |
| **Geozonas 🇮🇪** [EASA Common Repository](https://www.easa.europa.eu/) | Zonas UAS irlandesas `ie_geozones` (ArcGIS, ED-318, preliminar) | ✅ |
| **Geozonas 🇳🇱** [Ministerie van Infrastructuur en Waterstaat](https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart) | Zonas UAS neerlandesas, fichero ED-318 oficial como snapshot (`data/uas-zones-nl.json`, 761 zonas, 674 de ellas rojas; licencia CC0; estado a 2026-11-26); regla del semáforo para NL en el script de generación (CTR zonas 1, 2A, 2B rojas, zonas 3 y 4 amarillas); los espacios aéreos con límite inferior desde 120 m se omiten en el overlay del mapa pero se conservan en la consulta por punto | vía `zones-ed269.js` |
| **Geozonas 🇵🇹** [EASA Common Repository](https://www.easa.europa.eu/) / [ANAC](https://www.voanaeuropa.eu/) | Zonas UAS portuguesas `Portugal_Geo_Zones_Polygons` (vectorial ArcGIS, ~314 zonas; esquema derivado de KML) | ✅ |
| **Geozonas 🇱🇺** [DAC Luxemburgo](https://drones.geoportail.lu/) | Zonas UAS luxemburguesas, snapshot ED-269 (`data/uas-zones-lu.json`, 43 zonas; licencia CC0) | vía `zones-ed269.js` |
| **Geozonas 🇳🇴** [Luftfartstilsynet / dronesoner.no](https://dronesoner.no/) | Zonas UAS noruegas, snapshot ED-269 (`data/uas-zones-no.json`, 1390 zonas; licencia NLOD 2.0); zonas NOTAM temporales cargadas al pulsar (`notam-no.js`) | vía `zones-ed269.js` |
| **Geozonas 🇪🇪** [EANS](https://utm.eans.ee/) | Zonas UAS estonias, snapshot ED-269 (`data/uas-zones-ee.json`, 241 zonas; licencia: no indicada por el editor); las zonas temporales pueden tener hasta 7 días | vía `zones-ed269.js` |
| **Geozonas 🇸🇪** [LFV / Transportstyrelsen](https://dronechart.lfv.se/) | Zonas UAS suecas, snapshot ED-269 (`data/uas-zones-se.json`, 390 zonas; licencia CC BY 4.0), compuesto por siete capas WFS del LFV y el fichero de zonas ED-318 de la Transportstyrelsen; áreas NOTAM y AIP SUP cargadas al hacer clic (`notam-se.js`) | vía `zones-ed269.js` |
| **Geozonas 🇧🇪** [BCAA / skeyes Droneguide](https://map.droneguide.be/) | Zonas UAS belgas, snapshot ED-269 (`data/uas-zones-be.json`, 582 zonas; licencia: no indicada por el editor); se omiten las zonas cuyo límite inferior supera 120 m AGL, como en la vista predeterminada del mapa oficial; reutilización según la respuesta documentada de la BCAA (ref. G26-187 del 2026-09-16), con cuatro avisos que se muestran siempre bajo la lista de zonas; zonas NOTAM y zonas de prohibición temporales cargadas al hacer clic (`notam-be.js`) | vía `zones-ed269.js` |

---

## Arquitectura

```
skycheck.html               ← app completa (HTML + CSS + JS, ~9,4k líneas)
coordinates.html            ← página de coordenadas GPS2UTM: GPS → ETRS89/UTM, Gauss-Krüger, DHHN2016
coordinate-tools.js         ← núcleo de cálculo asociado (UTM, aproximación Gauss-Krüger, geoide GCG2016)
ctr-hoehenregeln.html       ← página informativa: reglas de altura de las CTR de DFS/DAS (NfL 2026-1-3960/-3981), sección y galería de aeropuertos
img/                        ← imágenes WebP de esa página (guía de la cuadrícula de alturas + galería de aeropuertos)
manifest.json               ← manifiesto Web App PWA
sw.js                       ← Service Worker (caché)
icon-192x192.png            ← icono de la app (pequeño)
icon-512x512.png            ← icono de la app (grande)
skycheck-icon.svg           ← icono fuente (vectorial)
netlify.toml                ← config Netlify (includes del bundle de funciones + reescritura de URL raíz)
netlify/
  functions/
    awc.js                  ← proxy NOAA AWC para METAR/TAF (sortea CORS)
    gfz.js                  ← proxy GFZ Potsdam para Kp/Hp30
    zones-fr.js             ← zonas UAS Francia (lee teselas espaciales de 2°, filtrado por bbox)
    zones-at.js             ← zonas UAS Austria (lee data/uas-zones-at.json; ?all=1 = overlay completo)
    zones-ed269.js          ← zonas UAS LU/NO/EE/SE/BE/NL (lee data/uas-zones-<cc>.json; prueba de superficie exacta; ?all=1 = overlay completo)
    notam-no.js             ← Noruega: proxy en vivo de las zonas NOTAM temporales (dronesoner.no, solo al hacer clic)
    notam-se.js             ← Suecia: proxy en vivo de las áreas de restricción NOTAM y AIP SUP (LFV, solo al hacer clic)
    notam-be.js             ← Bélgica: proxy en vivo de las zonas NOTAM y las zonas de prohibición temporales (Droneguide, solo al hacer clic)
data/
  uas-zones-fr.json         ← zonas UAS Francia ED-269 (snapshot mensual, sustituible)
  fr-zones-tiles/           ← índice espacial generado para la función Netlify
  context/fr/               ← teselas de viewport agrupadas de las cuatro capas de contexto de Francia
  uas-zones-at.json         ← zonas UAS Austria ED-269 (unas 290 zonas, actualizado automáticamente)
  uas-zones-at.version      ← marcador de la última release de Austro Control importada (idempotencia)
  uas-zones-{lu,no,ee,se,be,nl}.json ← zonas UAS ED-269 Luxemburgo / Noruega / Estonia / Suecia / Bélgica / Países Bajos (snapshots semanales)
  uas-zones-{lu,no,ee,se,be,nl}.version ← marcadores del último snapshot importado por país (idempotencia)
  dipul-airac/              ← capas AIRAC de tráfico aéreo de DiPUL extraídas (comprobación semanal)
  <cc>-protected.json       ← contexto: áreas protegidas (OSM, ODbL) — cc ∈ at,ch,es,dk,ie,fr
  <cc>-motorways.json       ← contexto: autopistas (OSM, ODbL)
  <cc>-powerlines.json      ← contexto: líneas eléctricas de alta tensión (OSM, ODbL)
  <cc>-rail.json            ← contexto: líneas ferroviarias principales (OSM, ODbL)
  gcg2016v2023-cm.i16       ← malla compacta del cuasigeoide GCG2016 (Int16, cm) para la página de coordenadas
scripts/
  build-eu-zones.mjs        ← genera los snapshots ED-269 de LU/NO/EE/SE/BE/NL a partir de las fuentes oficiales
  gen-context.mjs           ← generador reutilizable: Overpass → GeoJSON simplificado (líneas + polígonos)
  fetch-context.sh          ← controlador robusto: descarga con curl (reintento) + gen-context por capa, idempotente
  build-fr-spatial-data.mjs ← genera las teselas espaciales de 2° para Francia (índice de zonas + capas de contexto)
  build-gcg-web-grid.mjs    ← convierte el GeoTIFF oficial GCG2016 en la malla web compacta
  check-dipul-schema.mjs    ← comprobación semanal del esquema de DiPUL (`node scripts/check-dipul-schema.mjs`, solo lectura)
  README.md                 ← cómo añadir capas de contexto para un país nuevo
  test-coordinate-tools.cjs ← comprobación Node para coordinate-tools.js (`node scripts/test-coordinate-tools.cjs`)
tests/                      ← tests de Node (`node --test "tests/*.test.mjs"`)
.github/
  workflows/
    update-at-zones.yml     ← job mensual: obtiene la ED-269 más reciente de Austro Control → commit del fichero de datos
    update-eu-zones.yml     ← job semanal (lunes): actualiza los snapshots ED-269 de LU/NO/EE/SE/BE/NL → commit de los ficheros de datos
    update-de-airac.yml     ← job semanal: comprueba la oferta AIRAC de Mobilithek → extrae las capas de tráfico aéreo de DiPUL
    check-dipul-schema.yml  ← job semanal (miércoles): comprobación del esquema y del servicio DiPUL, sin commit
redirect.html               ← página de redirección opcional
```

> 🇨🇭 **CH no necesita nada de lo anterior** — la superposición del mapa es la capa WMS de geo.admin.ch y el detalle de las zonas proviene de la API REST Identify de geo.admin.ch, ambas invocadas directamente desde el navegador (CORS abierto). Sin función Netlify, sin fichero de datos alojado, sin workflow de actualización.

### Soporte multi-país (desde v0.73)

SkyCheck usa un **patrón de adaptador** para las fuentes de geozonas específicas de cada país. El país se detecta a través del nombre de host (p. ej. `skycheck-ch.netlify.app`) o del parámetro URL `?country=de|fr|at|ch|es|dk|ie|nl|pt|lu|no|ee|se|be`. Por defecto: `de`. La meteorología, ADS-B, METAR/TAF y el índice Kp son globales; el **idioma de la interfaz, el monumento de la sugerencia de búsqueda y el bounding box de geocodificación** se ajustan por país.

| País | Fuente de geozonas | Superposición | Lista de detalle / estado | Datos y actualizaciones |
|---|---|---|---|---|
| 🇩🇪 **DE** (por defecto) | DiPUL WMS (`uas-betrieb.de`) | teselas WMS | WMS GetFeatureInfo | servicio en vivo (oficial, siempre actual) |
| 🇫🇷 **FR** | Conjunto de datos ED-269 | polígonos/círculos en el cliente | `zones-fr.js` (filtro bbox) | `data/uas-zones-fr.json` (~3,6k zonas, sustituible) |
| 🇦🇹 **AT** | Austro Control ED-269 | todas las zonas dibujadas en el cliente (unas 290) | `zones-at.js` (filtro bbox) | `data/uas-zones-at.json` — **actualizado automáticamente cada mes** vía GitHub Actions (`update-at-zones.yml`) |
| 🇨🇭 **CH** | BAZL / geo.admin.ch `ch.bazl.einschraenkungen-drohnen` | teselas WMS | API REST **Identify** de geo.admin.ch | servicio en vivo (CORS abierto) — **sin función, sin fichero, sin workflow** |
| 🇪🇸 **ES** | ENAIRE servAIS `SRV_UAS_ZG_V0` | teselas WMS | API REST **Identify** de ArcGIS | servicio en vivo (CORS abierto) — **sin función, sin fichero, sin workflow** |
| 🇩🇰 **DK** | ArcGIS FeatureServer de Trafikstyrelsen | polígonos vectoriales en el cliente (~870, codificados por color) | consulta ArcGIS (bbox) | servicio en vivo (CORS abierto) — **sin función, sin fichero, sin workflow** |
| 🇮🇪 **IE** | EASA Common Repository `ie_geozones` | polígonos vectoriales en el cliente (76) | consulta ArcGIS (bbox) | servicio en vivo (CORS abierto, datos de EASA **preliminares**) |
| 🇳🇱 **NL** | Ministerie van IenW (ED-318) | 747 zonas dibujadas en el cliente (se omiten espacios aéreos con límite inferior desde 120 m) | `zones-ed269.js` (prueba de superficie exacta) | `data/uas-zones-nl.json` — **actualizado automáticamente cada semana** vía GitHub Actions (`update-eu-zones.yml`); CTR zonas 1, 2A, 2B rojas, zonas 3 y 4 amarillas |
| 🇵🇹 **PT** | EASA Common Repository / ANAC `Portugal_Geo_Zones_Polygons` | polígonos vectoriales en el cliente (~314) | consulta ArcGIS (bbox) | servicio en vivo (CORS abierto) — **sin función, sin fichero, sin workflow** |
| 🇱🇺 **LU** | DAC Luxemburgo ED-269 | todas las zonas dibujadas en el cliente (43) | `zones-ed269.js` (prueba de superficie exacta) | `data/uas-zones-lu.json` — **actualizado automáticamente cada semana** vía GitHub Actions (`update-eu-zones.yml`) |
| 🇳🇴 **NO** | Luftfartstilsynet / dronesoner.no ED-269 | todas las zonas dibujadas en el cliente (1390) | `zones-ed269.js` (prueba de superficie exacta) | `data/uas-zones-no.json` — **actualizado automáticamente cada semana** vía GitHub Actions (`update-eu-zones.yml`); zonas NOTAM en vivo al hacer clic (`notam-no.js`) |
| 🇪🇪 **EE** | EANS ED-269 | todas las zonas dibujadas en el cliente (241) | `zones-ed269.js` (prueba de superficie exacta) | `data/uas-zones-ee.json` — **actualizado automáticamente cada semana** vía GitHub Actions (`update-eu-zones.yml`); las zonas de corta duración pueden tener hasta 7 días |
| 🇸🇪 **SE** | LFV / Transportstyrelsen ED-269 (CC BY 4.0) | todas las zonas dibujadas en el cliente (390) | `zones-ed269.js` (prueba de superficie exacta) | `data/uas-zones-se.json` — **actualizado automáticamente cada semana** vía GitHub Actions (`update-eu-zones.yml`); áreas NOTAM y AIP SUP en directo al hacer clic (`notam-se.js`) |
| 🇧🇪 **BE** | BCAA / skeyes Droneguide | todas las zonas dibujadas en el cliente (582) | `zones-ed269.js` (prueba de superficie exacta) | `data/uas-zones-be.json` — **actualizado automáticamente cada semana** vía GitHub Actions (`update-eu-zones.yml`); zonas NOTAM y zonas de prohibición temporales en directo al hacer clic (`notam-be.js`); aviso bajo la lista de zonas |

Tres estilos de integración: **WMS + consulta por punto** (DE, CH, ES — servicios oficiales en vivo que renderizan todo el país y responden consultas por punto directamente), **vectorial ArcGIS en el cliente** (DK, IE, PT — GeoJSON obtenido en vivo de un ArcGIS FeatureServer, dibujado como polígonos codificados por color) y **fichero ED-269 alojado + función Netlify** (FR, AT, LU, NO, EE, SE, BE, NL — un conjunto de datos JSON en el repositorio, filtrado en el servidor; AT se refresca solo cada mes, LU/NO/EE/SE/BE/NL cada semana).

### ¿Cuántas geozonas por país?

Recuentos de zonas obtenidos directamente de la fuente en vivo de cada país (DE vía DiPUL WFS en las 31 categorías; ES vía ENAIRE ArcGIS; FR/AT desde los conjuntos de datos ED-269; CH desde el GeoJSON de geo.admin.ch; DK/IE vía ArcGIS FeatureServer; LU/NO/EE/SE/BE/NL desde las instantáneas ED-269 semanales en `data/`), normalizados por superficie terrestre:

| País | Geozonas | Superficie (km²) | Zonas por 1 000 km² |
|---|--:|--:|--:|
| 🇩🇪 **Alemania** | **88 635** | 357 592 | **≈ 248** |
| 🇪🇸 España | 15 787 | 505 990 | ≈ 31 |
| 🇨🇭 Suiza | 1 232 | 41 285 | ≈ 30 |
| 🇩🇰 Dinamarca | 870 | 42 952 | ≈ 20 |
| 🇧🇪 Bélgica | 582 | 30 689 | ≈ 19 |
| 🇱🇺 Luxemburgo | 43 | 2 586 | ≈ 17 |
| 🇫🇷 Francia | 3 642 | 551 695 | ≈ 6,6 |
| 🇪🇪 Estonia | 241 | 45 339 | ≈ 5,3 |
| 🇳🇴 Noruega | 1 390 | 385 207 | ≈ 3,6 |
| 🇦🇹 Austria | unas 290 | 83 879 | ≈ 3,4 |
| 🇮🇪 Irlanda\* | 76 | 70 273 | ≈ 1,1 |
| 🇸🇪 Suecia | 390 | 450 295 | ≈ 0,9 |

\* La cifra de Irlanda procede del EASA Common Repository, que aún es **preliminar** (el conjunto de datos nacional del IAA registra ~87), por lo que su recuento es indicativo, no completo.

**Alemania destaca enormemente** — aproximadamente **5,6×** el recuento absoluto del siguiente país (España) y unas **8×** la densidad de zonas de España/Suiza, **37×** la de Francia y **73×** la de Austria. El motivo es la zonificación excepcionalmente detallada de Alemania: designa zonas para categorías que los demás en gran medida no cubren — p. ej. **instalaciones industriales (24 482), propiedades residenciales (10 793), instalaciones ferroviarias (9 819), reservas naturales (9 012), incluso piscinas al aire libre (6 600)**. (La granularidad del recuento difiere entre los conjuntos de datos nacionales, lo cual es precisamente el punto: Alemania zonifica muchas más categorías con una resolución mucho más fina.)

### Base legal — las zonas son públicas por el derecho de la UE

Según el **artículo 15, apartado 3, del Reglamento de Ejecución (UE) 2019/947**, todo Estado miembro que defina geozonas UAS **debe poner esa información a disposición pública en un formato digital común y único** — la norma EUROCAE **ED-269 / ED-318** — explícitamente *con fines de concienciación geográfica*, es decir, para que aplicaciones y sistemas como SkyCheck puedan informar a los pilotos. La **Directiva de Datos Abiertos (UE) 2019/1024** enmarca además estos datos geoespaciales del sector público como reutilizables (lo geoespacial es una categoría de «conjuntos de datos de alto valor»). En resumen: la ley exige que los datos sean de acceso abierto; SkyCheck solo muestra la fuente oficial de cada país, con atribución. Las condiciones exactas de reutilización se fijan a nivel nacional, por lo que los proveedores de datos se acreditan arriba.

### Netlify Functions (proxys CORS)

Las API Aviation Weather y GFZ no envían cabeceras CORS, por lo que pasan por funciones Netlify:

- `awc.js` — redirige `aviationweather.gov/api/data/{metar,taf}`, añade cabeceras CORS, 10 s de timeout, caché de 90 s
- `gfz.js` — redirige las solicitudes a `kp.gfz.de` (Kp, Hp30)

### Carga asíncrona

La meteorología, el tráfico aéreo, METAR/TAF y el índice Kp se cargan en paralelo. La tesela GFZ Hp30 carga de forma asíncrona en segundo plano sin bloquear la vista principal — la página de estado aparece así en ~1 segundo.

### Detección de geozonas (DiPUL WMS GetFeatureInfo)

La petición WMS `GetFeatureInfo` usa una rejilla de 101×101 píxeles. El radio efectivo de búsqueda se controla mediante el tamaño del bounding box `δ`:

```javascript
δ = Math.max(0.001134, radiusM * 101 / (4 * 111320))
```

Esto permite escalar con precisión el radio de búsqueda entre 5 m y 100 m (calibrado empíricamente).

---

## Desarrollo local

```bash
# Servidor HTTP simple (Python)
python3 -m http.server 8091
# → http://localhost:8091/skycheck.html

# Con Netlify Functions (recomendado — si no, sin METAR/TAF/Kp)
npm install -g netlify-cli
netlify dev
# → http://localhost:8888/skycheck.html
```

> **Nota:** Sin `netlify dev`, las tarjetas METAR/TAF y GFZ fallan en local porque `/.netlify/functions/*` no está disponible. La meteorología, ADS-B y el espacio aéreo funcionan también con el servidor HTTP simple.

---

## Recomendación de vuelo — lógica de evaluación

| Criterio | Aviso | No-Go |
|---|---|---|
| Ráfagas | > 7 m/s | > 10 m/s |
| Índice Kp | > 3,3 (GPS degradado) | > 5,0 (GPS poco fiable) |
| Precipitación | > 0 mm | > 0,3 mm |
| Geozona | sin restricciones, zona tampón natural | zona de exclusión activa |

---

## Historial de versiones (extracto)

| Versión | Cambio |
|---|---|
| v26.12.120.0 | 🇳🇱 **Países Bajos con el fichero de zonas oficial.** `skycheck-nl` ya no lee sus zonas del EASA Common Repository (capa `Netherlands_ED318`, desactualizada, ~162 zonas), sino de un snapshot del fichero de zonas oficial del Ministerie van Infrastructuur en Waterstaat (GeoJSON ED-318, CC0, estado a 2026-11-26). Motivo: la nueva zonificación de las CTR desde el 2026-11-26 en torno a Schiphol, Róterdam, Lelystad, Maastricht y Groningen Eelde (zonas 1, 2A, 2B, 3, 4). Snapshot `data/uas-zones-nl.json`: 761 zonas, 674 de ellas rojas. Regla del semáforo (solo NL, en el script de generación): prohibida oficialmente = rojo; límite inferior desde 120 m = clasificación oficial; zonas por debajo de 120 m que excluyen la categoría abierta = rojo, con una nota sobre la reclasificación (664 zonas); en otro caso la clasificación oficial. Resultado: CTR zonas 1, 2A, 2B rojas; zonas 3 y 4 amarillas. Los textos oficiales contradictorios de la zona 3 se sustituyen por frases fijas (5 de 6); las zonas del día de recuerdo («Dodenherdenking 4 mei») solo están activas del 3 de mayo 22:00 UTC al 4 de mayo 22:00 UTC, y si no «actualmente inactiva». El overlay del mapa omite los espacios aéreos con límite inferior desde 120 m (14 zonas; 747 dibujadas); la consulta por punto los conserva. La actualización semanal (lunes 04:00 UTC) abarca ahora seis países con snapshot (LU/NO/EE/SE/BE/NL); una forma de condición, tipo, referencia de altura o unidad desconocidos, metadatos ausentes o pérdida de geometría interrumpen la generación y el snapshot anterior se mantiene. 494 tests de Node. Límites conocidos: las zonas militares con horario por día de la semana permanecen amarillas de forma permanente (los horarios no se evalúan); sin semáforo según la altura; los operadores de la categoría específica ven rojo donde podrían volar; la actualización depende de la página del ministerio; la tarea semanal no ejecuta los tests; la consulta por punto se limita a 50 resultados (NL hoy como máximo 6 por punto); el banner nombra dos motivos a la vez; Irlanda y Portugal siguen leyendo del EASA Common Repository (vigencia sin comprobar). |
| v26.12.119.0 | 🧭 **Ir al centro de una localidad en lugar de un callejón sin salida.** Si no se encuentra una dirección o la búsqueda de direcciones falla, aparece una lista de opciones bajo el campo de búsqueda en lugar de un cuadro de diálogo: localidades reconocidas en la entrada («München · centro»), centros recordados y las búsquedas recientes. Un clic abre el mapa allí; el punto exacto se elige después pulsando en el mapa. Las localidades proceden de un tercer servicio independiente (búsqueda de localidades de Open-Meteo: solo localidades, sin calles). Tras cada búsqueda correcta, la aplicación recuerda en el navegador el centro de la ciudad encontrada (hasta diez), de modo que esta lista de emergencia funciona también sin ningún servicio de búsqueda. Si falla el servicio de sugerencias, al escribir aparecen sugerencias de localidades. Límites conocidos: los nombres de localidades son ambiguos (gana el resultado más poblado del país activo); la lista solo existe en este navegador. |
| v26.10.118.9 | 🔎 **Aviso en lugar de una lista de sugerencias vacía.** Mientras el servicio de sugerencias (Photon) no esté disponible, al escribir una dirección parecía que no ocurría nada. El cuadro de sugerencias muestra ahora «Sugerencias no disponibles en este momento. Escriba la dirección completa y pulse Intro o ‹Comprobar›» (5 idiomas); la búsqueda se realiza entonces mediante el servicio de reserva. |
| v26.10.118.8 | 🔎 **La búsqueda de direcciones de reserva tolera palabras incompletas o sobrantes.** Con Photon caído, Nominatim respondía «no encontrado» a muchas entradas habituales, porque exige que cada palabra corresponda al mismo objeto y no conoce palabras parciales («geschwister scholl platz mün», «geschwister scholl platz lmu münchen»). Sin resultados, la aplicación reintenta ahora hasta dos veces sin la última palabra (con 1,1 s de separación, según las normas de uso); las palabras omitidas deben aparecer como inicio de palabra en el resultado, para no devolver un lugar homónimo en otro sitio. El mensaje «ubicación no encontrada» está ahora traducido (5 idiomas) y pide una entrada completa. Límite conocido: mientras Photon esté caído no hay sugerencias al escribir. |
| v26.10.118.7 | 🔎 **La búsqueda de direcciones ya no se queda colgada cuando Photon falla.** El geocodificador público Photon (photon.komoot.io) estaba inestable; como la consulta no tenía límite de tiempo, el indicador de carga podía girar indefinidamente tras introducir una dirección. La búsqueda de direcciones y la búsqueda inversa se cancelan ahora a los 6 segundos. Si Photon falla al pulsar «Comprobar», Nominatim (OpenStreetMap) toma el relevo, limitado al país activo; las sugerencias al escribir nunca usan Nominatim (normas de uso). Si fallan ambos servicios, aparece un mensaje claro en lugar de un texto de error sin procesar. Límites conocidos: la búsqueda inversa (botón de ubicación, clic en el mapa) no tiene servicio de reserva y muestra coordenadas; el mensaje «Standort nicht gefunden.» está en alemán en todos los idiomas. |
| v26.10.118.6 | ✈️ **La vista principal avisa cuando faltan datos de tráfico aéreo.** Hasta ahora, la alarma de vuelo bajo de la vista principal se desactivaba en silencio durante una caída de datos. Ahora muestra un aviso naranja «Sin datos de tráfico aéreo – aviso de aeronaves a baja altura inactivo», sin sonido, que se puede cerrar; vuelve a aparecer en una nueva ubicación y desaparece cuando regresan los datos. Volver a la página de inicio ahora restablece el aviso de alarma y la campana. |
| v26.10.118.5 | ✈️ **Tráfico aéreo vía adsb.lol/adsb.fi.** airplanes.live cerró su API pública, por lo que faltaba el tráfico aéreo en todas las variantes de país y la app mostraba el mensaje engañoso «límite de peticiones». Una nueva Netlify Function `adsb` consulta ahora adsb.lol y recurre a adsb.fi. El mensaje dice ahora «Datos de tráfico aéreo no disponibles actualmente». La vista de alarma de aeronaves consulta cada 5 segundos, muestra «Conectando» hasta recibir los primeros datos y, tras dos consultas fallidas seguidas, un aviso naranja «Sin datos de tráfico aéreo – alarma de aeronaves inactiva» en lugar de fallar en silencio. Límite conocido: en la vista principal, la alarma de vuelo bajo sigue desactivándose en silencio durante una caída; solo la tarjeta «Tráfico aéreo» muestra la caída. |
| v26.10.118.4 | 🇩🇪 **Mapa de altura: una zona temporal de prohibición de vuelo activa tiene prioridad; comprobación semanal del esquema de DiPUL.** Las zonas temporales de prohibición activas (U_NFZ, WFS `dipul:temporaere_betriebseinschraenkungen`) aparecen como una capa vectorial roja separada sobre la trama, en lugar de colorear celdas (las zonas pequeñas se perdían entre la trama). El cursor muestra «Zona prohibida temporal · <nombre>» en lugar de una altura. La lista se consulta para toda la zona CTR y se actualiza en cada comprobación sin reconstruir la trama. Si la consulta falla, se mantienen las zonas conocidas y la leyenda y el cursor muestran «Zonas prohibidas temporales no comprobables». Límite conocido: `inaktive_temporaere_betriebseinschraenkungen` solo es accesible por WMS, así que una fila que la lista de zonas considera activa es desconocida para el cursor y la capa vectorial. Nuevo: `.github/workflows/check-dipul-schema.yml` y `scripts/check-dipul-schema.mjs` (miércoles 06:23 UTC, sin artefactos ni caché) comprueban campos, capas, valores, la ruta de GetFeatureInfo y el orden del BBOX. Una ejecución en rojo es la alarma (cambio de esquema, bloqueo o caída total); una caída parcial es solo una advertencia. |
| v26.10.118.3 | 🇩🇪 **Las prohibiciones temporales de vuelo de DiPUL (U_NFZ) se muestran en rojo.** Las restricciones temporales caían a amarillo en la lógica de estado, porque allí no se conocía el tipo. Una U_NFZ activa es ahora roja („Zona prohibida/restringida“) y cuenta como No-Go. La validez depende de la hora de inicio y fin: una zona en curso o que empieza en 24 horas se considera activa; una zona terminada o que empieza más tarde aparece en gris como „actualmente inactiva“, con su hora de inicio o fin en UTC, y se muestran los límites de la capa inactiva. Las horas ilegibles o una regla de repetición establecida siguen activas (valor seguro por defecto). Los motivos de No-Go aparecen ahora primero en el banner y en el estado del mapa. Los códigos de aeródromo (`INT_APT`, `CIVIL`, `GLIDING`, `LIGHT_AIRCRAFT`, `OTHER`) siguen en amarillo a propósito. |
| v26.10.118.2 | 🇩🇪 **Alturas CTR tras el cambio de esquema de DiPUL.** DiPUL renombró sus campos de límites de altura (`lower_limit_altitude`/`_alt_ref`/`_unit` etc. → `lower_limit_ft_msl`, `lower_limit_m_agl`, `upper_limit_ft_msl`, `upper_limit_fl_pa`), por lo que SkyCheck ya no recibía un límite MSL: la cuadrícula de alturas solo coloreaba la zona 1 y faltaba la altura máxima en metros en todos los aeropuertos. El nuevo `dipulLimits()` lee ambos formatos; la fórmula de altura no cambia. Los límites superior e inferior del panel de zonas vuelven a mostrar valores. |
| v26.10.118.1 | 🇸🇪 **Las zonas restringidas permanentes de Suecia se muestran en rojo.** 146 de las 160 áreas restringidas (capa LFV `mais:RSTA`, desde el suelo) se clasifican ahora como prohibidas (semáforo rojo, polígono rojo) en lugar de requerir autorización (amarillo), de forma coherente con las áreas restringidas temporales de NOTAM y AIP SUP. Las descripciones de los datos, incluidas las indicaciones sobre posibles permisos de la Transportstyrelsen, no cambian; las áreas de 5 km alrededor de aeropuertos siguen requiriendo autorización. Las 14 áreas cuya descripción oficial exige un permiso solo cuando se anuncia mediante NOTAM o AIP SUP (p. ej. el sur del archipiélago de Estocolmo, el norte de Gotland) siguen requiriendo autorización (amarillo); una vez activadas aparecen en rojo mediante el botón en directo. Decisión del propietario; instantánea `data/uas-zones-se.json` regenerada, sin cambios en el cliente. |
| v26.10.118.0 | 🇸🇪🇧🇪 **Suecia y Bélgica.** Dos nuevas variantes por país (`skycheck-se`, `skycheck-be`) con zonas oficiales como instantáneas ED-269 actualizadas semanalmente (`data/uas-zones-{se,be}.json`, 390 / 582 zonas). **Suecia:** siete capas WFS del LFV más el fichero de zonas ED-318 de la Transportstyrelsen (CC BY 4.0); áreas restringidas y áreas de 5 km alrededor de aeropuertos = requiere autorización; zonas de control, zonas de tráfico (de información), áreas de 1 km alrededor de helipuertos y áreas peligrosas = condicional; las 68 zonas UAS con sus ventanas de validez tal como figuran en el fichero. **Bélgica:** WFS de Droneguide (skeyes, por cuenta de la BCAA), sin los polígonos de husos horarios del mundo y sin zonas cuyo límite inferior supera 120 m AGL (como la vista predeterminada del mapa oficial); licencia no indicada por el editor; reutilización según la respuesta documentada de la BCAA (ref. G26-187 del 2026-09-16) con cuatro avisos que la aplicación muestra siempre bajo la lista de zonas. **Botón en directo** ahora también para Suecia (`notam-se`: áreas NOTAM con el filtro del mapa oficial, solo a nivel del suelo, más las áreas AIP SUP vigentes cerca del suelo) y Bélgica (`notam-be`: zonas NOTAM y zonas de prohibición temporales), además de Noruega. **Nueva regla para los cinco países ED-269:** una zona cuenta como «actualmente inactiva» cuando todas sus ventanas de activación han terminado o empiezan dentro de más de 24 horas («Not yet active — starts <AAAA-MM-DD HH:mm> UTC»); una ventana que empieza en menos de 24 horas cuenta como en curso. El script de construcción y el workflow cubren `se` (directorio de ocho ficheros) y `be` (un fichero); valores de restricción o indicaciones de altitud desconocidos abortan la construcción de ese país. 299 tests de Node. **Ronda de correcciones tras la revisión final:** indicación de la fuente para los cinco países con instantáneas (Suecia con el enlace CC BY 4.0 y «adapted») en la atribución del mapa; enlaces legales SUP suecos codificados correctamente; clasificación NOTAM RD/W… condicional, cualquier otro R… prohibido; resultados en vivo ordenados activos – zonas de instantánea – inactivos; línea de aviso belga en el panel del mapa antes de la indicación NOTAM; límites de tiempo por país en el workflow. |
| v26.10.117.2 | **La app instalada arranca en claro.** Los colores de splash y tema de `manifest.json` pasan de oscuro a claro `#eef4fb`, y el estilo de la barra de estado de iOS de `black-translucent` a `default`, a juego con la interfaz clara por defecto introducida en v26.10.117.0. Las apps ya instaladas recogen los nuevos colores con retraso o tras reinstalar, según el sistema operativo. |
| v26.10.117.1 | 🛟 **El fallo de datos de zonas ahora es visible.** Si falla la consulta de geozonas (error HTTP, tiempo de espera, sin conexión), SkyCheck muestra ahora **«Datos de zonas no disponibles»** con semáforo **amarillo** en lugar de «sin restricciones» en verde — en los doce países. La lista de zonas muestra un recuadro de aviso con enlace a la fuente oficial; el panel del mapa, una entrada gris. Una consulta correcta sin resultados sigue en verde; los respaldos con ficheros locales se mantienen. Un servicio que no responde pasa al aviso de fallo tras **20 segundos**; mientras dura la consulta, el banner muestra **«Comprobando el espacio aéreo …»** en lugar de «sin restricciones». Alemania: una respuesta 200 que no es salida de GeoServer cuenta como fallo; Dinamarca y Alemania muestran resultados parciales junto con el aviso de fallo. No cubierto: (1) la superposición del mapa de todo el país; (2) Alemania: una capa DiPUL que responde con un error del servidor se omite el resto de la sesión y sus zonas faltan entonces sin aviso; (3) mientras se ejecuta una consulta, la lista de zonas y el panel del mapa pueden seguir mostrando las entradas del punto anterior; (4) la línea meteorológica del banner conserva el idioma anterior tras un cambio de idioma hasta la siguiente comprobación. 147 tests de Node. |
| v26.10.117.0 | 🇱🇺🇳🇴🇪🇪 **Luxemburgo, Noruega y Estonia.** Tres nuevas variantes por país (`skycheck-lu`, `skycheck-no`, `skycheck-ee`) con geozonas oficiales ED-269 como instantáneas actualizadas semanalmente (`data/uas-zones-{lu,no,ee}.json`, 43 / 1390 / 241 zonas; fuentes: DAC Luxemburgo CC0, Luftfartstilsynet / dronesoner.no NLOD 2.0, EANS). Nueva función de Netlify `zones-ed269` con prueba de área exacta (punto en polígono o borde dentro del radio de búsqueda). Las zonas cuyas ventanas de activación han terminado por completo siguen visibles como «actualmente inactiva» (amarillo en lugar de rojo). **Noruega:** las áreas de restricción temporal NOTAM se cargan en directo al hacer clic mediante la nueva función `notam-no`, se dibujan en rojo discontinuo y cuentan para el semáforo durante 5 minutos. **Estonia:** una nota fija indica que las zonas de corto plazo pueden tener hasta 7 días de antigüedad. Los nombres de zona ahora se escapan como HTML en el banner de estado y en el panel del mapa. **La interfaz ahora arranca en modo claro por defecto** (una elección guardada, incluido el oscuro, se respeta). 39 tests de Node. |
| v26.08.116.8 | 🌍 **Página de reglas de altura CTR: 5 idiomas más (FR/ES/IT/NL/PL), selector de idioma con banderas SVG + rediseño del gráfico.** `ctr-hoehenregeln.html`. **(1) Idiomas:** ahora en **7 idiomas** — alemán, inglés y los nuevos **francés, español, italiano, neerlandés, polaco** (i18n completa de todos los textos, bloques HTML, tablas, etiquetas del gráfico SVG y tarjetas). **(2) Selector:** el botón de texto DE/EN se sustituyó por un **desplegable con banderas SVG** — muestra la bandera activa, clic para elegir; banderas SVG robustas; detección por `?lang=`, localStorage y `navigator.language`. **(3) Gráfico:** la sección transversal se rediseñó — la colina de la zona 2 pasó a meseta plana de baja altura, el aeródromo ahora se sitúa en su propia elevación de referencia, **barras de altura de la zona 1 eliminadas** (sin autorización general → sin regla de altura), línea de referencia flotante confusa eliminada, línea de techo «tope = elev. aeródromo + 25 m» añadida, grupo de edificios redibujado como un perfil urbano más ancho sobre el límite zona 2/3, y nota «a escala» engañosa del marcador de 800 m eliminada. |
| v26.08.116.7 | 🇩🇪 **Página de reglas de altura CTR: añadida NfL 2026-1-3959 (principios del BMV) — condiciones generales + anotación de 800 m de visibilidad.** `ctr-hoehenregeln.html` (DE+EN). Añade la NfL **2026-1-3959** superior (principios del BMV para UAS en espacio aéreo clase D, base de 3960/3981) como primera referencia. Nueva **caja «Otras condiciones»** con las condiciones generales de la 3959, encabezada por un **aviso see-and-avoid** destacado: el ATC **no establece separación** (tampoco de estela turbulenta) ni da **información de tráfico** — la evitación de colisiones es responsabilidad exclusiva del piloto remoto. Además: **visibilidad mínima ≥ 800 m** (salvo cerca de obstáculos / con autorización individual), vuelos autónomos prohibidos, BVLOS y enjambre permitidos. La sección transversal SVG gana una **anotación a escala «Visibilidad ≥ 800 m»** (cielo superior izquierdo, apartada de las escenas de obstáculos). Solo `ctr-hoehenregeln.html`; subida de APP_VER. |
| v26.08.116.6 | 🇩🇪 **Página de reglas de altura CTR: galería ampliada a los 24 CTR-D, agrupada por DFS/DAS + esquema de nombres autodescriptivo.** `ctr-hoehenregeln.html`. La galería de rejillas de altura cubre ahora **los 24 CTR-D alemanes** — se añadieron los 6 aeropuertos que faltaban: **Erfurt-Weimar (EDDE), München (EDDM)** (DFS) y **Dortmund (EDLW), Paderborn-Lippstadt (EDLP), Niederrhein/Weeze (EDLV), Mönchengladbach (EDLN)** (DAS). La galería se divide en dos grupos etiquetados — **control DFS · NfL 2026-1-3960 · 15 CTR-D** y **control DAS · NfL 2026-1-3981 · 9 CTR-D**. Todas las imágenes renombradas a un esquema autodescriptivo `hoehengrid_<nfl>_<dfs\|das>_<slug>_<icao>.webp` (18 existentes vía `git mv`, 6 nuevas convertidas); el array `ports` ganó campos de NfL + autoridad; texto introductorio 18 → 24. |
| v26.08.116.5 | 🇩🇪 **Página de reglas de altura CTR: segunda disposición general NfL 2026-1-3981 (DAS) + ambas NfL citadas juntas.** `ctr-hoehenregeln.html` (DE+EN). Añade **NfL 2026-1-3981** (CTR con control de aeródromo DAS / DFS Aviation Services) como contrapartida de la **NfL 2026-1-3960** (DFS) existente. Ambas NfL se citan ahora **juntas** en cada punto normativo (eyebrow, subtítulo, caja de autorización, notas de precisión, pie, meta, enlace de análisis de obstáculos, lista de referencias). Nueva línea del subtítulo: **las mismas alturas rigen en los 24 CTR-D — 15 con control DFS, 9 con control DAS**; más una frase que explica DFS frente a DAS (mismas reglas, distinta dependencia ATC). Solo `ctr-hoehenregeln.html`; subida de APP_VER. |
| v26.08.116.4 | 🇩🇪 **Gráfico de reglas de altura CTR: regla de obstáculos + lista de documentos.** `ctr-hoehenregeln.html` (DE+EN). La sección transversal SVG visualiza ahora la regla de obstáculos (envolvente verde ±30 m / +15 m): aerogenerador (zona 4, por encima del techo), mástil de radio (zona 3, elevado localmente → de lo contrario 0 m/rojo), y un grupo de 3 edificios sobre una meseta plana en zona 3 donde el más alto en un radio de 30 m fija la referencia +15 m — cada uno con un dron ✓, más un dron ⚠ justo fuera (>30 m). Nueva sección «Weitere Dokumente» (`.reflist`) con 3 nuevas referencias de DFS (PDF de normativa DFS, PDF de info breve DFS-AS, página web DFS-AS) junto a los documentos principales existentes. |
| v26.08.116.3 | 🇩🇪 **Enlace a las reglas de altura CTR en la página de inicio.** La fila de fuentes/botones de la página de inicio (`.l-sources`) muestra ahora como primer elemento un chip de función con borde de acento **«📐 CTR-Höhenregeln»** (enlace relativo `ctr-hoehenregeln.html`, abre en pestaña nueva). Nueva clase CSS `.l-src-feature` que lo distingue de los chips de fuente grises. Solo enlace, sin cambios de lógica. |
| v26.08.116.2 | 🇩🇪 **Página de reglas de altura CTR: aclaración de la regla de obstáculos + referencia info-procedimiento DFS.** `ctr-hoehenregeln.html` (DE+EN), puramente aditivo: (a) nuevo recuadro «Obstacle rule: no blanket +15 m» (`obstacleNote`) — la proximidad a un obstáculo (≤ 30 m lateralmente, ≤ 15 m por encima) es el único caso para superar los techos de zona, y no otorga derecho a volar ≥ 15 m sobre el suelo en todas partes (el terreno no es un obstáculo); enlaza un documento de análisis jurídico (Google Doc); (b) tarjeta de regla «hindernisnah» precisada; (c) **PDF info-procedimiento de DFS** (dipul.de) añadido como enlace «(DFS-Info)» en los 15 hiperenlaces de la NfL (HTML estático + i18n DE/EN). |
| v26.08.116.1 | 🔧 **Sustitución de los mapas base de CARTO.** CARTO puso fin al acceso anónimo a sus mapas base (las teselas ahora muestran una marca de agua «API KEY REQUIRED»). El estilo «Dark» usa ahora teselas OSM normales invertidas mediante filtro CSS (sin clave API, zoom 19); el estilo claro «Hell» de CARTO, ya redundante, fue eliminado (ciclo: Dark → OSM → Satélite). CSP depurada. |
| v26.08.116.0 | 🇩🇪 **Página de reglas de altura CTR: modo oscuro, conmutador DE/EN, traducción al inglés.** `ctr-hoehenregeln.html` gana una barra superior con un **conmutador de tema** (☀️/🌙; fija `data-theme`, persiste en `localStorage`, respeta `prefers-color-scheme` + `?theme=`; setter inline temprano contra el FOUC) y un **conmutador de idioma DE/EN** (persiste `ctrhr-lang`, respeta `?lang=`, por defecto según el idioma del navegador). Un **sistema i18n** completo (`T={de,en}`, `applyLang`) traduce cada nodo estático (`data-i18n`/`data-i18n-html`) y reconstruye la escena SVG, las tarjetas de reglas y los textos alt de la galería por idioma. El texto alemán permanece en el HTML como respaldo sin-JS/SEO. |
| v26.08.115.1 | 🇩🇪 **Página de reglas de altura CTR: capítulo de precisión, reserva de seguridad, enlaces NfL.** `ctr-hoehenregeln.html`: (a) un término «− reserva de seguridad (≈ 5 m)» en la fórmula explicativa (en rojo, marcado explícitamente como recomendación que la rejilla en vivo NO resta — el cálculo en `skycheck.html` no cambia); (b) un capítulo final «Wie genau sind diese Höhenwerte?» (fuente MDE y tabla zoom→resolución, precisión de altura RMSE/LE90, efectos bosque/pendiente, lógica de redondeo, nota DGM1); (c) corrección: las dos tarjetas de efectos usaban por error la clase numerada `.steps` (un badge azul «1» tapaba el título) → `.factgrid` sin numeración; (d) NfL 2026-1-3960 ahora enlazada en los cinco puntos visibles (antes solo intro + pie de página). |
| v26.08.115.0 | 🇩🇪 **Página de reglas de altura CTR: tutorial + galería de aeropuertos.** `ctr-hoehenregeln.html` añade (1) un tutorial ilustrado «So funktioniert das Live-Höhengitter» — una captura anotada de Stuttgart con cinco marcadores numerados (botón de rejilla, trama de color, leyenda, tooltip, overlay de estado), una lista de cinco tarjetas-paso y un recuadro con la fórmula `altura máx (AGL) = min(techo sobre el suelo, altitud del aeropuerto + techo − altitud del terreno)`; (2) una galería de 18 aeropuertos alemanes con CTR-D como rejilla WebP de carga diferida (`img/hoehengrid-flughoehen-drohnen-<ciudad>.webp`, ~2,5 MB en total). Todas las capturas recomprimidas a WebP (1600 px). La NfL 2026-1-3960 ahora también está enlazada en la introducción. |
| v26.08.114.3 | 🇩🇪 **Leyenda de la rejilla de alturas + infografía de reglas.** La leyenda de la rejilla de alturas muestra ahora marcas de altitud bajo la escala (`0 · 25 · 45 · ≥65 · 100 m`), un botón ⓘ abre una nueva página alojada **`ctr-hoehenregeln.html`** (una infografía en sección transversal de las alturas máximas de vuelo de drones por zona CTR según la NfL 2026-1-3960; el PDF oficial de la NfL está enlazado en su pie de página), y la leyenda se elevó por encima del botón de pantalla completa para que ya no se solapen. CSP ampliado con Google Fonts para la nueva página. |
| v26.08.114.2 | 🇩🇪 **Etiquetas de datum de altura.** La altitud del terreno en el panel de zona muestra ahora el datum vertical del MDE («≈ X m MSL (DEM, EGM96)» — teselas Terrarium = EGM96, respaldo Open-Meteo = EGM2008), y el tooltip del cursor de la rejilla de alturas añade la altitud del terreno como **DHHN2016** («… m AGL · terreno ≈ X m DHHN2016»; la altitud ortométrica del MDE equivale a DHHN2016 en Alemania con diferencia inferior al metro, por debajo de la precisión propia del MDE). |
| v26.08.114.1 | 🇩🇪 **Altitud del terreno puntual desde teselas DEM (fiable).** La altitud del terreno mostrada en el panel de zona («≈ X m MSL») dependía solo de la API de elevación de Open-Meteo y quedaba vacía («—») en su límite diario; ahora proviene principalmente de las **teselas de elevación DEM** (sin límite diario, coherente con la rejilla de alturas), con Open-Meteo solo como respaldo tolerante (basta el punto central). El «m MSL» ya estaba. |
| v26.08.114.0 | 🇩🇪 **Rejilla de alturas sobre teselas de elevación DEM + robustez del chequeo.** La rejilla lee ahora el terreno desde **teselas de elevación DEM** (Terrarium/AWS Open Data, ~25 m/px) en vez de muchas consultas puntuales de Open-Meteo: unas pocas teselas PNG dan el terreno a resolución completa de toda la CTR → relieves naturales, el **Domberg ya es visible**, cálculo ~1,6 s, y el cursor es **preciso al instante** (sin esperas). El mapa de calor es un único `L.imageOverlay` nítido (sin costuras/artefactos) y la escala tipo semáforo está calibrada a los topes de la DFS (25 m naranja, 45 m amarillo). **Robustez** (corrige errores en producción de 113.2): meteo/Kp/tráfico son no fatales cada uno, una fuente caída ya no vacía todo el chequeo; `fetchWeather` usa una ventana de 6 días + tiempo de espera (la de 7 días expiraba en BrightSky); se corrige una errata `$alarm`. |
| v26.08.113.2 | 🇩🇪 **Rejilla de alturas afinada.** Celdas finas de ~300 m con renderizador de lienzo (antes ~940 m), que se ciñen a los límites redondeados de la CTR — las celdas gruesas se salían de los bordes y podían mostrar un valor verde de zona 4 en un punto de zona 3. El terreno ahora se interpola bilinealmente desde una malla de apoyo gruesa, con reintento por bloque y relleno de huecos por vecino más cercano, de modo que una petición de altitud limitada ya no vacía media CTR. El cursor ahora calcula la **altura máxima en la posición exacta** (un valor interpolado inmediato y luego la altitud Open-Meteo precisa en ese punto) — notablemente menor en colinas como el Domberg — mostrada como una etiqueta oscura bajo el cursor para no solapar el tooltip de zona de DiPUL. Móvil: el panel de geozonas se coloca siempre bajo la barra de botones (de varias filas), sin solapamientos (S24 Ultra y menores). La fórmula de altura ya era correcta. |
| v26.08.113.0 | 🇩🇪 **La rejilla de alturas ahora cubre toda la CTR (rediseño WFS).** El mapa de calor tipo semáforo abarca ahora la **totalidad** de la zona de control de la DFS (como la GRID checa) en lugar de una rejilla de 3 km centrada en el marcador, y se **calcula una sola vez por CTR y se almacena en caché**: hacer clic en nuevas posiciones dentro de la misma CTR ya no la reconstruye (corrige la desaparición intermitente del mapa/botón tras varios clics). Nueva fuente: el **WFS de DiPUL** (`dipul:kontrollzonen`) proporciona los polígonos exactos de las subzonas (cada `U_CONTROL_ZONE_1…4` con su límite inferior MSL); cada celda se asigna a su subzona **correcta** mediante punto-en-polígono, se obtiene el terreno (Open-Meteo) y se colorea con `computeCtrFlightInfo`, de modo que los escalones 2/3/4 son reales en vez de una única zona detectada aplicada a todo. El conmutador permanece visible en toda Alemania; el carácter vinculante sigue siendo DiPUL / NfL. |
| v26.08.112.0 | 🇩🇪 **Rejilla de alturas (conmutable).** Un mapa de calor tipo semáforo de la altura máxima de vuelo por celda dentro de una zona de control de la DFS (CTR 2–4), inspirado en la GRID de DroneMap checa. Híbrido: el WMS de DiPUL muestra los límites de las subzonas; la nueva superposición colorea una rejilla de terreno de 13×13 (~3 km, lote de Open-Meteo) mediante la ya existente computeCtrFlightInfo, usando la zona CTR detectada en la ubicación. Conmutador de mapa propio + leyenda; solo aparece dentro de una CTR alemana 2/3/4. Es una aproximación (una única subzona detectada aplicada a toda la rejilla: en terreno llano dentro de una zona se lee bastante uniforme; los escalones 2/3/4 aparecen al pasar de una subzona a otra); el carácter vinculante sigue siendo DiPUL / NfL. |
| v26.08.111.0 | 🇳🇱🇵🇹 **Países Bajos y Portugal añadidos** (`skycheck-nl`, `skycheck-pt`) vía **EASA Common Repository** (vectorial ArcGIS, CORS abierto) con el adaptador estilo IE: NL = ED-318 (~162 zonas, color según `restriction`), PT = esquema derivado de KML (~314 zonas, color según `Restriction`, tipo desde `FolderPath`, contacto ANAC). Cableado de país + superposición nacional ampliados a `nl`/`pt`. ED-269 checo en la hoja de ruta. |
| v26.08.110.2 | **Orden de la página de inicio clarificado.** Las variantes de SkyCheck específicas por país aparecen ahora primero, seguidas de SkyAlarm, PointCloud Manager, GPS2UTM y MetaLens. |
| v26.08.110.1 | **Navegación entre aplicaciones completada.** SkyCheck incluye ahora una tarjeta de PointCloud Manager junto a SkyAlarm y GPS2UTM. |
| v26.08.110.0 | **Integración de GPS2UTM y formato de versión compartido.** La página de inicio enlaza con GPS2UTM mediante el logotipo tipográfico blanco/rojo/cian compartido. SkyCheck utiliza ahora `vYY.MM.major.subversion`, mostrado completo en el encabezado de la aplicación, el pie de página y la pestaña del navegador. |
| v1.09 | **Controles de mapa contraíbles en cualquier tamaño de pantalla.** La barra de herramientas compacta de una sola fila y los detalles contraídos de meteorología, elevación y coordenadas reemplazan ahora también las antiguas superposiciones de escritorio, de modo que las vistas en pantalla dividida y las previsualizaciones anchas utilizan la misma interfaz que los teléfonos. |
| v1.08 | **Superposiciones de mapa compactas para móvil.** La barra de herramientas del mapa se reduce a una sola fila en los teléfonos; los radios de búsqueda de 5/100/200 m y el círculo de alarma de 1,5 km se abren bajo demanda. La lista de zonas permanece visible mientras que la meteorología, el terreno y las coordenadas son contraíbles; los cuadros emergentes de direcciones ya no duplican las coordenadas GPS. |
| v1.07 | **Conversión de coordenadas GPS y datum vertical.** Las posiciones WGS84/ETRS89 muestran ahora UTM de inmediato, además de detalles ampliables de Gauss-Krüger y GCG2016/DHHN2016. `coordinates.html` es un conversor de GPS en vivo para móvil, con el punto de control oficial de Lübben integrado como verificación numérica. |
| v1.06 | **Superposiciones claras refinadas.** Los controles del mapa, el panel de estado, el botón de pantalla completa y el selector de mapa usan ahora superficies claras translúcidas sobre OSM. Los controles siguen un sistema rectangular coherente de 32 px y las capas contextuales conservan su color. Verificado en escritorio y móvil de 390 px. |
| v1.05 | **Tema/mapa vinculados y vista local de Austria reparada.** La interfaz clara selecciona OSM y la oscura CARTO Dark; el botón de estilo del mapa sigue disponible. Sin Netlify Functions, la vista local carga ahora el archivo ED-269 de Austro Control y muestra las zonas aeroportuarias y de control. |
| v1.04 | **Interfaz clara global.** Un botón de sol/luna en la portada y en la navegación de resultados cambia toda la interfaz, guarda la preferencia y sincroniza la vista de alarma integrada. Está disponible en las siete variantes nacionales; el estilo del mapa sigue siendo independiente. |
| v1.03 | **Rendimiento en Francia.** Las cuatro capas de contexto de OSM ya no se cargan como archivos completos de país, sino agrupadas por teselas de vista de 2° — para París esto reduce la transferencia de ~4,1 MB a ~0,25 MB gzip. La función de zonas francesas también lee solo las teselas espaciales relevantes en un arranque en frío, en lugar del conjunto de datos completo de 8,8 MB. |
| v1.02 | **Rendimiento del análisis puntual.** Sin cargador de pantalla completa que bloquee, un círculo de análisis animado, consultas en paralelo, cachés espaciales de corta duración, renderizado en canvas y una caché de navegador/CDN mejorada. |
| v0.98 | **El título de la pestaña del navegador ahora sigue el idioma de la interfaz.** La etiqueta `<title>` era una cadena alemana estática nunca conectada a la i18n — todos los sitios que no son DE mostraban un título de pestaña en alemán. Ahora `document.title` se establece a partir de una clave i18n `docTitle` en `applyLang()` — se actualiza al cargar (según el idioma predeterminado del país) y en cada cambio de idioma, en los cinco idiomas. |
| v0.97 | Capas de contexto ampliadas a CH, ES, DK, IE y FR. Las superposiciones de Austria de la v0.96 (áreas protegidas, autopistas, líneas eléctricas, ferrocarriles) existen ahora para todos los países que no son DE (DE ya las tiene a través de DiPUL). El cliente se ha generalizado — CONTEXT_META + CONTEXT_COUNTRIES, un archivo de datos por país (data/<cc>-<layer>.json); el grupo de botones de activación aparece automáticamente para cualquier país listado. El generador es ahora una única herramienta reutilizable (scripts/gen-context.mjs + un robusto controlador fetch-context.sh con reintentos de curl y reanudación) que une los segmentos de OSM en polilíneas largas antes de simplificar, lo que redujo notablemente el tamaño de los países grandes (autopistas de FR de 9 a 3,5 MB, ES de 6 a 2,9 MB antes de gzip). Francia se recorta a un cuadro delimitador metropolitano (el área ISO arrastraría los territorios de ultramar). Añadir un país en el futuro = generar los datos + agregar el código a CONTEXT_COUNTRIES (véase scripts/README.md). |
| v0.96 | 🇦🇹 Capas de contexto para Austria. skycheck-at ahora puede superponer cuatro capas adicionales, activables de forma individual — áreas protegidas (parques nacionales, Natura 2000, reservas naturales, áreas de protección del paisaje, parques naturales, reservas de la biosfera, elementos protegidos del paisaje, monumentos naturales), autopistas, líneas eléctricas de alta tensión y ferrocarriles principales. Obtenidas de OpenStreetMap (ODbL) como instantáneas GeoJSON estáticas y presimplificadas en data/at-*.json (generadores en scripts/), cargadas de forma diferida al activarlas y dibujadas como superposiciones vectoriales de color en el lado del cliente. Son contexto informativo (orientación para mantener distancias) — la comprobación vinculante de zonas sigue siendo la de Austro Control / dronespace.at, por lo que no intervienen en la evaluación del estado de vuelo. Inspiradas en drohnenkarte.at, que utiliza las mismas fuentes abiertas. |
| v0.95 | Hotfix para v0.94: el reemplazo global de-DE→_locale() había alcanzado también la propia definición del mapa _LOCALES (de: _locale()), que leía _LOCALES mientras este aún se estaba inicializando — un error de zona muerta temporal (temporal dead zone) que impedía que toda la aplicación arrancara. Se restauró el literal 'de-DE'. (node --check no detecta errores de sintaxis; se trataba de una regresión solo en tiempo de ejecución, descubierta en la prueba de humo en vivo.) |
| v0.94 | Auditoría completa de i18n — se acabaron las filtraciones de alemán a otros idiomas. Varias secciones renderizadas dinámicamente (análisis de punto de rocío/engelamiento, etiquetas METAR/TAF, base de nubes estimada, mensajes de carga/error, ventanas emergentes de los marcadores de aeronaves, alertas y la marca de tiempo «Actualizado») estaban codificadas de forma fija en alemán o solo volvían a renderizar sus etiquetas estáticas al cambiar de idioma — de modo que los usuarios de inglés/francés seguían viendo alemán. Ahora todas las cadenas visibles para el usuario pasan por la tabla de i18n (16 claves nuevas × 5 idiomas), un asistente _locale() gobierna todo el formato de fecha/hora (antes fijado en de-DE) y al cambiar de idioma se vuelven a renderizar todas las secciones dinámicas de resultados, no solo las etiquetas estáticas data-i18n |
| v0.93 | Pulido de la pantalla de inicio y precisión por país. (1) Nuevo mosaico de inicio «SkyCheck en otros países» que enumera todas las variantes de los demás países como enlaces directos, con el mismo estilo del logotipo (Sky en blanco · Check en cian · -xx en coral); el país actual se omite y las etiquetas siguen el idioma de la interfaz. (2) Fuentes de geozonas por país: la barra de fuentes en las páginas de inicio y de resultados (y el conmutador de capa del mapa, antes «zonas DiPUL») muestra ahora el proveedor correcto de cada país en lugar de DiPUL en todas partes — DE DiPUL/DFS, FR Géoportail, AT Austro Control, CH BAZL, ES ENAIRE/EASA, DK Trafikstyrelsen, IE EASA. (3) Ajustes totalmente localizados en los cinco idiomas (antes solo en alemán); la opción de modo de capa DiPUL — que solo afecta a Alemania — queda oculta fuera de DE, dejando únicamente el ajuste de previsión a 48 h, independiente del país |
| v0.92 | 🇪🇸 **Selector de fuente para España**: la pantalla de inicio permite elegir la fuente de geozonas — **EASA** Common Repository (vectorial ArcGIS del lado del cliente, coloreado por tipo de zona, basado en el área visible; por defecto) o **ENAIRE** servAIS (el WMS oficial anterior). EASA muestra polígonos de zona más nítidos y transparentes en lugar de la capa WMS que cubre toda España; la elección se conserva en `localStorage` |
| v0.91 | 🇮🇪 Corrección: `getLegalLink` fallaba con valores `legal` numéricos (el campo `Paragraf` de Dinamarca es un número), lo que tumbaba toda la canalización de renderizado de DK — convertido a cadena antes de la coincidencia del regex |
| v0.90 | 🇩🇰 **Dinamarca** (`skycheck-dk`) e 🇮🇪 **Irlanda** (`skycheck-ie`): dos adaptadores **vectoriales ArcGIS** del lado del cliente — DK desde el FeatureServer de Trafikstyrelsen, IE desde el EASA Common Repository (ED-318, preliminar). Ambos obtienen GeoJSON directamente (CORS abierto), colorean los polígonos por categoría y admiten la superposición de todo el país |
| v0.89 | Búsqueda de direcciones restringida al país activo mediante el filtro `countrycode` de Photon (elimina los resultados vecinos transfronterizos que el bounding box dejaba pasar) |
| v0.88 | **Búsqueda de direcciones acotada al país**: `geocode()` estaba cableado a Alemania (`lang=de` + un bounding box alemán) — cada variante de país solo devolvía sugerencias alemanas. Ahora se usa un bounding box e idioma de UI por país |
| v0.87 | **Valores por defecto por país**: placeholder de búsqueda con un monumento de la capital (DE Puerta de Brandeburgo, FR Torre Eiffel, AT catedral de San Esteban, CH Palacio Federal, ES Puerta del Sol) e idioma de UI por defecto según el país en la primera visita |
| v0.86 | 🇪🇸 **España** (`skycheck-es`): nuevo adaptador de país siguiendo el patrón DE/CH — capa **WMS** de ENAIRE servAIS para la superposición + **ArcGIS Identify** de ENAIRE para la lista de detalle/estado (límites de altitud estructurados, enlaces legales). CORS abierto, sin función/fichero/workflow |
| v0.85 | 🇨🇭 **Suiza** (`skycheck-ch`): nuevo adaptador de país siguiendo el patrón DE — capa **WMS** de geo.admin.ch para la superposición del mapa + API REST **Identify** de geo.admin.ch para la lista de detalle/estado. Ambas con CORS abierto, por lo que no se necesita función Netlify, ni fichero alojado, ni workflow de actualización |
| v0.84 | 🇦🇹 La superposición del mapa AT dibuja ahora **todas** las zonas austriacas (overlay de país completo vía `?all=1`, como el WMS de DE) en lugar de solo las zonas filtradas por punto en la ubicación marcada |
| v0.83 | 🇦🇹 **Austria** (`skycheck-at`): nuevo adaptador de país. `zones-at.js` analiza el conjunto de datos ED-269 de Austro Control; `data/uas-zones-at.json` se **actualiza automáticamente cada mes** mediante un workflow de GitHub Actions (`update-at-zones.yml`) |
| v0.78–v0.82 | Pasada de seguridad y calidad (escape XSS + CSP, corrección de la unidad de visibilidad METAR, completitud en 5 idiomas, correcciones de defectos de alarma, hielo/niebla/visibilidad en la vista en vivo) — véase `docs/code-review-2026-07-16.md` |
| v0.76 | Corrección de race condition: los polígonos / círculos de geozonas FR aparecen ahora en el primer renderizado del mapa (antes solo tras doble clic con re-fetch). `drawZoneOverlay` se ejecutaba antes de la creación del mapa; ahora se redibuja tras la inicialización usando la caché `lastZones` |
| v0.75 | i18n del nombre de país: el banner de la página de inicio y el pie de página muestran el nombre del país activo en el idioma de UI elegido (p. ej. dominio FR + UI ES → "Verificación de vuelo de dron · Francia"). Nueva tabla `COUNTRY_NAMES`, helper `_country()`, marcador `{country}` interpolado por `_t()`. `fltcatDisclaimer` despaisificado (regla UE válida sin mención de país) |
| v0.74 | Superposición cartográfica FR: las geozonas en modo FR se dibujan ahora como polígonos / círculos Leaflet en el mapa (además de la lista). `zones-fr.js` devuelve la geometría; `drawZoneOverlay()` renderiza en el cliente. El conmutador de zonas sigue siendo compatible |
| v0.73 | Arquitectura de adaptador por país (etapa 1): soporte multi-país para geozonas. Detección de país vía parámetro URL (`?country=fr`) o nombre de host; nueva función Netlify `zones-fr.js` lee JSON ED-269 para Francia (`data/uas-zones-fr.json`, ~3,6k zonas), DE conserva DiPUL WMS |
| v0.72 | Texto del modal Info corregido (público objetivo, categoría específica, nueva sección de privacidad); README convertido de solo alemán → 5 idiomas |
| v0.71 | 5 idiomas soportados (DE / EN / FR / ES / PL); selector de idioma en la página de inicio |
| v0.70 | Modal info de categoría de vuelo (VFR / MVFR / IFR / LIFR) |
| v0.69 | Enlace de nubosidad a Windy; viento METAR con símbolo ° y códigos de color |
| v0.68 | Enlace SkyAlarm en la página de inicio |
| v0.67 | Botón de estilo de mapa elevado por encima de la atribución de Leaflet (corrección de z-index) |
| v0.66 | Overlay de baja altitud estrechado, conmutador de estilo de mapa en el mapa principal |
| v0.65 | Corrección: caracteres literales `\n` en el HTML de la sección METAR |
| v0.64 | Nueva Netlify Function `awc.js` como proxy CORS para NOAA AWC (METAR/TAF) |
| v0.63 | Fórmula δ de `fetchZones` calibrada empíricamente, radio por defecto 100 m |
| v0.58 | Acoplamiento de radio de geozona 5 m / 100 m |
| v0.57 | Banner de instalación PWA (`beforeinstallprompt`) |
| v0.54 | Integración METAR/TAF, marcadores de aeródromos en el mapa, tarjeta METAR |
| v0.35 | Vista de alarma de aeronave (pantalla completa, ADS-B, Haversine, Web Audio, mapa Leaflet) |
| v0.27 | Selector de idioma DE/EN, I18N completo |
| v0.20 | Variable `APP_VER`, marca de tiempo de medición Kp |
| v0.15 | GFZ cargado de forma asíncrona, Netlify Function como proxy primario, tiempo de carga ~1 s |
| v0.14 | Función serverless Netlify `gfz.js` como proxy CORS fiable |
| v0.10 | Gráfico de barras GFZ Hp30 (4 × medición + previsión) |

---

## Privacidad

SkyCheck no rastrea ni almacena datos del usuario. La app es una mera aplicación web — incluso la "instalación" como PWA solo coloca un icono y no instala nada de forma persistente. Los datos se cargan solo temporalmente y desaparecen al salir de la app.

---

## Licencia y responsabilidad

Alemania, Francia, Austria, Suiza, España, Dinamarca e Irlanda · Operación en VLOS · Sin responsabilidad por la exhaustividad o exactitud de los datos mostrados. El uso de la app no sustituye ninguna autorización oficial requerida. SkyCheck es una **ayuda de orientación** — la autorización legalmente exigida y la liberación final del espacio aéreo se emiten a través de los portales nacionales competentes (p. ej. **DFS Aviation Services** para DE, **Austro Control Dronespace** para AT, **skyguide** para CH).

Las fuentes de datos están sujetas a sus respectivas licencias (DWD Open Data, GFZ CC BY 4.0, adsb.lol (ODbL), adsb.fi, NOAA Public Domain, DiPUL, Austro Control, BAZL / swisstopo geo.admin.ch, ENAIRE, Trafikstyrelsen, Ministerie van Infrastructuur en Waterstaat (CC0), EASA).
