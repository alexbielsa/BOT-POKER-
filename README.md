# Póker TFG: asesor de manos, analizador de historiales y mesa de bots

Herramientas de Texas Hold'em No Limit en el navegador para partidas privadas entre amigos y mesas sin dinero:

1. **Asesor de manos.** Introduces tu mano a mano (cartas, posición, ciegas, bote, lo que pasó antes) y recibes una recomendación (retirarse, pasar, pagar, apostar o subir, con tamaño) y su razonamiento: equidad, odds del bote, EV y rango estimado del rival.
2. **Analizador de historiales.** Importa historiales exportados y calcula VPIP, PFR, 3-bet, AF, WTSD, W$SD y ganancias por posición, y marca posibles errores en cada mano.
3. **Simulador de bots.** Un bot autónomo juega contra bots rivales o contra una persona en un reto 1 contra 1.

Abre `index.html` en cualquier navegador. No necesita servidor ni instalación, y **no se conecta a ninguna sala de póquer**: no lee la pantalla, no lee memoria de otros programas y no hace clics por ti. Todo lo que analiza lo escribes o importas tú.

## Asesor de manos

Pensado para tardar 5–10 segundos por decisión:

- **Cartas:** cuadrícula de 52 cartas (dos clics para tu mano, tres para el flop, uno por turn y river) o texto rápido, por ejemplo `AhKd Ks7d2c`. Pulsa una carta elegida para quitarla.
- **Situación:** botones para tamaño de mesa (HU a 9), posición, acción previa (nadie, limp, subida, 3-bet, 4-bet+) y, después del flop, quién subió preflop.
- **Cantidades:** el bote y lo que hay que pagar se rellenan solos con tamaños típicos; los botones ⅓, ½, ⅔, bote y 1,5x fijan la apuesta del rival.
- **Rival:** perfiles genéricos (tight, regular, loose-pasivo, agresivo) o un jugador real de tus historiales importados, con su VPIP y PFR.
- **Esc** empieza la mano siguiente y mueve tu posición un puesto, como el botón.
- En el móvil, la recomendación queda fija en una barra abajo.

Cómo decide: preflop, rangos de apertura por posición, 3-bet de valor con el top 3,5–7%, y pagar si la equidad realizable contra el rango del que sube supera las odds del bote (con odds implícitas para parejas pequeñas); con 15 bb o menos, all-in o retirarse. Postflop, equidad Monte Carlo (2.500 simulaciones) contra el rango estimado del rival, estrechado según su línea y el tamaño de su apuesta, comparada con las odds del bote; cuenta outs de proyectos de color y escalera.

## Analizador de historiales

Formatos admitidos:

- **PokerStars** en texto (también Home Games, dinero ficticio y torneos).
- **PokerNow**: el CSV de registro (`entry,at,order`). Escribe tu nombre en la mesa para que el analizador sepa cuáles son tus cartas.

Las manos repetidas no se importan dos veces. Los posibles errores se buscan en las decisiones con cartas conocidas (las tuyas y las enseñadas en showdown) y se clasifican en gravedad alta, media o baja, con el EV estimado cuando se puede calcular.

## Sesiones y varios jugadores

Cada sesión guarda su jugador, sus ciegas, las manos consultadas y las manos importadas. Puedes tener varias a la vez (por ejemplo, una por amigo o por partida), cambiar entre ellas sin perder lo que estabas escribiendo, combinarlas en las estadísticas, y exportarlas o importarlas en JSON. Se guardan en el navegador (`localStorage`) y se sincronizan entre pestañas abiertas.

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
- `src/advisor.js`: lógica del asesor (sin interfaz).
- `src/history.js`: lectura de historiales, estadísticas y detección de errores.
- `src/asesor-ui.js`, `src/asesor.html`: interfaz del asesor, del analizador y de las sesiones.
- `src/mesa.html`: cabecera con la mesa de bots en vivo.
- `tests/`: pruebas con `node --test tests/*.test.js` (Node 18 o superior).
- `src/engine.js`: evaluador de manos, motor de juego, bots rivales y bot principal.
- `src/solver.js`: solvers CFR+ postflop y preflop.
- `src/ui.js`, `src/hu.js`: interfaz de la mesa, sesiones, optimizador y reto heads-up.
- `src/head.html`, `src/body.html`: estilos y estructura de la página.
- `build.sh`: vuelve a montar `index.html` a partir de `src/`.

## Supuestos

Ciegas 1/2, 100 bb al empezar cada mano, sin rake. Los solvers trabajan sobre juegos abstractos simplificados, así que la estrategia es aproximada.
