# Planos de edificios

Un archivo por edificio: `edificios/<id>.json`. Se dibujan en la página (zona, edificio, Mapear este edificio) o se escriben a mano.

Antes de construir un edificio en el juego:

1. `node edificio.js revisar <id>`: no debe salir MAL. Lo que salga como `ojo` se pregunta, no se inventa.
2. `node edificio.js ver <id>`: el plano explicado en texto.
3. `node edificio.js piezas <id>`: muros ya cortados, puertas, ventanas, suelos y objetos como cajas 3D. El juego se arma con esto.

## Medidas

- Todo en metros y grados.
- Plano visto desde arriba: `x` a la derecha, `y` hacia abajo. El (0, 0) es la esquina superior izquierda del plano.
- `giro` es en sentido del reloj visto desde arriba.
- `origen` es el (0, 0) en metros del mapa: este y sur desde la esquina noroeste. `lat` y `lon` son ese mismo punto.
- Del plano al mapa: `este = origen[0] + x·cos(giro) − y·sin(giro)`, `sur = origen[1] + x·sin(giro) + y·cos(giro)`.
- En `piezas`, `centro` es `[x, y, z]` con `z` hacia arriba desde la calle, y `medidas` es `[largo, grueso, alto]` antes de girar.
- Unreal usa centímetros, X adelante, Y derecha y Z arriba: con X = este y Y = sur basta multiplicar por 100, y el giro conserva su signo.

## Campos

| Dónde | Campo | Qué es |
|---|---|---|
| edificio | `nombre`, `nombreJuego` | Nombre real y el que se ve en el juego |
| piso | `nivel`, `alto` | 0 es planta baja; alto de suelo a suelo |
| muro | `a`, `b`, `grueso`, `tipo` | Línea central; `exterior` o `interior` |
| abertura | `muro`, `desde`, `ancho`, `alto`, `base` | `desde` se mide del punto `a` del muro al inicio de la abertura; `base` es la altura sobre el suelo |
| abertura | `tipo` | `puerta`, `cortina` (metálica), `ventana`, `hueco` |
| cuarto | `nombre`, `x`, `y`, `ancho`, `fondo` | Rectángulo desde su esquina superior izquierda; no crea muros |
| objeto | `tipo`, `x`, `y`, `ancho`, `fondo`, `alto`, `giro` | `x`, `y` es el centro; `alto` 0 llega al techo |

Escaleras: con `giro` 0 se sube hacia arriba del plano (menos `y`), con 90 hacia la derecha. Llegan al piso siguiente y abren un hueco en su suelo.
