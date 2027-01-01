# Istmo City · Mapa

Avance del mapa, zona por zona: https://yokyznt.github.io/istmo-city-mapa/

Cada zona mide 250 × 250 m. Gris: sin mapear. Amarillo: faltan detalles. Verde: los seis pasos hechos y nada pendiente.

`node zona.js` muestra las órdenes. La primera vez: `git config --global istmo.nombre "tu nombre"`.

## Edificios por dentro

En la página: toca una zona, elige un edificio y dibuja pisos, muros, puertas y ventanas. El formato y las órdenes para los agentes están en [FORMATO.md](FORMATO.md).

## Nombres y vistas

`datos/lugares.json`: `barrios` es `[nombre, x, y, negocios]` y `lugares` es `[nombre, x, y, tipo, importancia 0 a 4]`, en metros desde la esquina noroeste. El centro de cada barrio se calculó con las direcciones de sus negocios, no es un límite oficial.

## Fuentes

- Negocios y barrios: INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE) 11/2026.
- Satélite: Esri World Imagery (Esri, Vantor, Earthstar Geographics, and the GIS User Community). Se pide en vivo y solo como referencia: no se descarga, no se guarda y no va en el juego.
- Relieve: Terrain Tiles en AWS, con datos SRTM y USGS.

Datos del mapa © colaboradores de OpenStreetMap, disponibles bajo la licencia [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
