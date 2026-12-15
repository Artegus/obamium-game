# OBAMIUM — Arena Lunar

FPS retro en primera persona por rondas. Defiende la base lunar de oleadas de **obamitas**
(mini pirámides) y, cada 5 rondas, del gran jefe **OBAMIUM**.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # build de producción en dist/
```

**Jugar online:** https://artegus.github.io/obamium-game/ (se publica automáticamente en GitHub Pages
con cada push a `main`, mediante `.github/workflows/deploy.yml`).

## Controles

| Tecla             | Acción                              |
| ----------------- | ----------------------------------- |
| WASD / flechas    | Moverse                             |
| Ratón             | Apuntar                             |
| Clic izquierdo    | Disparar                            |
| Clic derecho / F  | Culatazo (golpe cuerpo a cuerpo)    |
| G                 | Lanzar granada                      |
| Espacio           | Saltar (se puede subir a las cajas) |
| R                 | Recargar                            |
| 1 / 2 / Q / rueda | Cambiar de arma                     |
| ESC               | Pausa (sensibilidad con + / -)      |
| M                 | Música on/off                       |

### Móvil y tablet

Se juega **en horizontal**: en vertical el juego se pausa y pide girar el dispositivo (en Android,
además, al tocar en un menú se pasa a pantalla completa y se bloquea la orientación).

| Control                        | Acción                                        |
| ------------------------------ | --------------------------------------------- |
| Mitad izquierda (joystick)     | Moverse (aparece donde pones el dedo)         |
| Arrastrar en la derecha        | Apuntar                                       |
| FUEGO                          | Disparar (arrastrándolo también apuntas)      |
| SALTO / GOLPE / ● / CARGA      | Saltar, culatazo, granada y recargar          |
| Panel de munición              | Cambiar de arma                               |
| II                             | Pausa (sensibilidad, música, abandonar)       |

Las iniciales de los récords se eligen con flechas, estilo recreativa. Se puede añadir a la pantalla
de inicio (manifest con orientación horizontal y pantalla completa). Para probar los controles táctiles
en un ordenador: `?touch`.

## Reglas

- **Rondas**: cada ronda trae más enemigos y más variados. Entre rondas aparecen botiquines y munición.
- **Puntuación**: cada baja suma puntos. Encadenar bajas en menos de 3 s sube el **combo** (×2, ×3… hasta ×5);
  recibir daño lo rompe. Disparar a la **punta** de un obamita es **CRÍTICO** (×1.75).
  Superar una ronda da bonus, y si es **sin recibir daño**, +1000 extra.
- **Récords**: los 8 mejores se guardan en `localStorage` con iniciales de 3 letras.

### La arena

- **Balcones** norte y sur (3,2 m) con dos escaleras cada uno; en ellos hay un portal de aparición.
- **Torres** este y oeste (5 m): se sube con las **plataformas de salto** verdes.
- **Zigurat** central escalonado, pilares, muretes de cobertura y **pilas de cajas** por las que se trepa saltando.
- Los enemigos también saben subir: usan las escaleras y las plataformas de salto para alcanzarte.

### Granadas, culatazo y cajas

- **Granadas (G)**: empiezas con 2 (máx. 5). Rebotan, explotan a los 1,8 s o al tocar a un enemigo,
  y lanzan por los aires a los obamitas cercanos. Cuidado: también te hacen algo de daño.
  Se consiguen de **cajas de suministros**, de los enemigos (los de oro las sueltan a menudo) y al derrotar al jefe.
- **Culatazo (clic derecho)**: golpea a todos los enemigos de un cono delante de ti y los **empuja por el aire**
  (útil para tirarlos de los balcones). Las bajas a golpes dan ×1,5 puntos. Al jefe le hace daño pero no lo mueve.
- **Cajas de suministros** (de madera, con marca amarilla): se rompen a tiros, a golpes o con explosiones y
  sueltan granada, salud o munición. Se reponen al empezar cada ronda; algunas están en lo alto de las torres y balcones.

### Enemigos

| Enemigo           | Desde ronda | Comportamiento                                                  |
| ----------------- | ----------- | --------------------------------------------------------------- |
| Obamita           | 1           | Avanza saltando y golpea cuerpo a cuerpo                        |
| Obamita Veloz     | 2           | Rojo, pequeño y muy rápido                                      |
| Obamita Tóxico    | 3           | Verde, mantiene la distancia y escupe bolas de energía          |
| Obamita de Oro    | 4           | Grande, lento y muy resistente                                  |
| Obamita del Vacío | 6           | Kamikaze: explota cerca de ti (y daña también a otros enemigos) |

### OBAMIUM (rondas 5, 10, 15…)

Flota sobre la arena mirándote. Dispárale **a la cara** para hacer críticos. En sus rondas sólo entran
un par de súbditos por los portales (y como mucho 4 vivos contando los que invoca). Ataques:
ráfagas de proyectiles, **aplastamiento** con onda expansiva (¡salta para esquivarla!),
**embestida** e **invocación** de súbditos. Por debajo del 50 % de vida se pone **furioso**.

## Estilo retro

- El mundo se renderiza a **240 px de alto** y se escala con píxeles duros.
- Pasada final con **cuantización de color + dithering Bayer 4×4**, viñeta y scanlines CRT.
- Texturas reducidas y posterizadas en tiempo de carga (las variantes de color de los obamitas
  se generan a partir de las texturas del modelo `final_obama.gltf`).
- HUD y menús con una **fuente bitmap 5×7** propia.
- Música y efectos chiptune sintetizados con WebAudio; los disparos y la recarga usan los samples de `public/assets/audio`.

## Estructura

```
src/
  main.ts              arranque
  game/
    Game.ts            estados, rondas, combate (hitscan), puntuación
    config.ts          todos los parámetros de ajuste (armas, enemigos, jefe, puntos)
    renderer.ts        render a baja resolución + post-proceso retro
    assets.ts          carga de gltf/texturas y skins de las pirámides
    level.ts           arena lunar y colisiones estáticas
    player.ts          movimiento FPS y cámara
    weapons.ts         armas y viewmodel
    enemies.ts         obamitas
    boss.ts            OBAMIUM
    grenades.ts        granadas del jugador
    crates.ts          cajas de suministros rompibles
    projectiles.ts, particles.ts, pickups.ts
    hud.ts, font.ts    HUD y menús pixelados
    touch.ts           controles táctiles (joystick, botones, menús)
    audio.ts           samples + sintetizador + música
```

En desarrollo, `?nolock` permite jugar sin pointer lock y `window.__game.debugStart(5)` empieza directamente en la ronda del jefe.

## Créditos

- **Modelo de OBAMIUM** (la pirámide con la cara de Obama, `public/assets/obamium/`): creado por **fuzzy_nt**.
  Todas las variantes de color de los obamitas y del jefe se generan a partir de su modelo y textura.
