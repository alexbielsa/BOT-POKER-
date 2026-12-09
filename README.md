# Mesa de bots: NL Hold'em

Simulador de Texas Hold'em No Limit en el navegador, con fichas ficticias. Un bot autónomo juega contra bots rivales o contra una persona en un reto 1 contra 1.

Abre `index.html` en cualquier navegador. No necesita servidor ni instalación, y no se conecta a ninguna sala de póquer.

## Qué incluye

- **Mesa 6-max en vivo:** el bot juega contra 5 rivales (Roca, Maníaco, Calling station, Regular TAG, Novato, Clon de equidad) y explica cada decisión.
- **Reto heads-up:** una persona juega contra el bot, con un marcador de bb/100 e intervalo de confianza del 95%.
- **Sesiones largas:** miles de manos repartidas en días, con límite de pérdida diario, gráfica de ganancias y estadísticas (VPIP, PFR, AF, W$SD).
- **Solvers CFR+:** uno postflop heads-up (25 niveles de fuerza, apuestas del 33/75/125% y subida) y otro preflop heads-up (20 grupos de manos).
- **Explotación:** desvíos frente a calling stations, nits y maníacos según sus estadísticas.
- **Optimizador:** compara variantes de parámetros con las mismas cartas.
- **La matemática del bot:** combinatoria, equidad por Monte Carlo, odds del bote, EV, equilibrio de Nash, CFR+, explotación y varianza.

## Estructura

- `index.html`: la página completa en un solo archivo.
- `src/engine.js`: evaluador de manos, motor de juego, bots rivales y bot principal.
- `src/solver.js`: solvers CFR+ postflop y preflop.
- `src/ui.js`, `src/hu.js`: interfaz de la mesa, sesiones, optimizador y reto heads-up.
- `src/head.html`, `src/body.html`: estilos y estructura de la página.
- `build.sh`: vuelve a montar `index.html` a partir de `src/`.

## Supuestos

Ciegas 1/2, 100 bb al empezar cada mano, sin rake. Los solvers trabajan sobre juegos abstractos simplificados, así que la estrategia es aproximada.
