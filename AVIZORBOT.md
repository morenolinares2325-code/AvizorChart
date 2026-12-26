# AvizorBot — estado real, pruebas y cómo seguir

Documento de trabajo. Se escribe aquí lo que se ha medido, no lo que nos
gustaría que pasara. Fecha: diciembre de 2026.

---

## 1. Arquitectura: quién decide qué

Un trader humano hace dos cosas con dos partes distintas de la cabeza:
la **disciplina** (no arriesgar de más, poner siempre el stop, no operar antes
de un dato, no abrir dos veces lo mismo) y el **juicio** (esto es una ruptura
real, esto es una trampa).

Reparto en AvizorBot:

| | Dónde vive | Qué puede hacer |
|---|---|---|
| **Disciplina** | `AvizorBot.mq5`, en el terminal | Obligatorio. Funciona sin internet, sin servidor y sin IA. |
| **Juicio** | Web + Mesa IA | Solo **vetar** una entrada o **pedir** que se proteja/cierre. |

**Jerarquía: el código decide qué se puede hacer, la IA decide si se hace.**
Si discrepan, gana el código. La IA no puede abrir nada que las reglas no
permitan, no puede quitar ni alejar un stop, y no puede saltarse el límite
diario. Si la IA no contesta, el experto sigue protegiendo lo abierto pero no
abre nada nuevo.

Por qué no todo IA: no se puede backtestear (el modelo ya conoce la historia y
además no es determinista), así que no hay forma de demostrar que sea rentable
antes de arriesgar dinero. Por qué no todo código: el código no distingue una
ruptura real de una trampa del día de las nóminas.

---

## 2. Lo que dicen las pruebas (y es incómodo)

Banco de pruebas: 12 pares de divisas + oro, H1 y H4, desde octubre de 2012
hasta marzo de 2022. Costes de spread y swap estimados, stop evaluado **antes**
que el objetivo dentro de la misma vela (el supuesto pesimista, que es el
honesto). Método: se elige la configuración con 2012–2018 y se comprueba, sin
tocar nada, en 2019–2022.

El simulador está validado: entradas al azar sin costes dan +0,00R de media
(como debe ser) y un simulador con "bola de cristal" da +1,07R.

### Resultado por idea

Resultado = beneficio medio por operación, medido en múltiplos del riesgo (R).
Un sistema que gana dinero necesita **R positivo fuera de la muestra de ajuste**.

| Idea | Ajuste (2012-18) | Comprobación (2019-22) |
|---|---|---|
| Triángulo/compresión + volumen + trailing | **+0,108R** | −0,191R |
| Triángulo compresión (variante estrecha) | +0,124R | +0,001R |
| Cruce EMA 9/50 con filtro de tendencia | +0,039R | −0,007R |
| Supertrend diario + Supertrend H4 | +0,018R | −0,007R |
| Cruce de la EMA 19 (lo que propusiste) | −0,051R de media | −0,069R de media |
| Doble suelo / doble techo | −0,056R | −0,094R |
| Vela envolvente / pin bar en soporte | −0,117R | −0,092R |
| Bandera tras impulso | −0,151R | −0,248R |
| Supertrend 10 / 1,4 + SL 1,5 ATR + TP 2R (tu ajuste) | −0,017R | −0,072R |
| AvizorBot v1.10 tal y como estaba | — | −0,060R |
| Entradas al azar (control) | — | −0,094R |

**222 configuraciones probadas. 23 dieron beneficio en el periodo de ajuste.
De esas 23, solo 2 siguieron en positivo al comprobarlas, y por un margen
indistinguible de cero.**

Esto no significa que no exista nada rentable. Significa que **ninguna de estas
combinaciones de indicadores, por sí sola, lo es** sobre este conjunto de datos.
Es el resultado normal: si un Supertrend con dos parámetros diera dinero, no
habría industria de fondeo.

### Lo que sí se aprende

1. **Patrones + Supertrend + volumen es la familia menos mala**, y dentro de
   ella la compresión/triángulo con filtro de volumen es la única que llegó a
   cero en la comprobación. Tu intuición apunta al sitio correcto; lo que falla
   es esperar que eso solo baste.
2. **El cruce de EMA 19 solo no sirve.** Da muchísimas señales (más de 1.800 en
   el periodo) y casi todas se las come el coste. Con filtro de tendencia y
   trailing mejora, pero se queda en cero.
3. **El trailing y el breakeven cambian el resultado más que el indicador de
   entrada.** La misma señal con TP fijo da −7,2 y con trailing −3,4 (por cada
   100 € arriesgados). Ahí hay más margen de mejora que en buscar otro oscilador.
4. **El filtro de volumen aporta**; el filtro de EMA 200 quita más de lo que da
   en estos pares.

### Qué hace falta para aprobar un fondeo (simulación de Montecarlo)

Con 2R de ganancia por 1R de pérdida y aproximadamente una operación al día:

| Ventaja por operación | Riesgo 0,25% | Riesgo 1% |
|---|---|---|
| Ninguna (0R) | 18–44% de aprobados | menos |
| +0,10R | **83–89%** | baja |
| +0,20R | 97–100% | — |

Conclusión práctica: **no hace falta un sistema espectacular, hace falta uno con
+0,10R de ventaja real y riesgo del 0,25–0,5% por operación.** Arriesgar el 1%
baja la tasa de aprobados aunque el sistema sea el mismo: el límite de pérdida
diaria te saca antes de que la ventaja tenga tiempo de notarse.

---

## 3. Propuesta: qué probar, en este orden

El experto nuevo trae las cinco estrategias como parámetro, para medirlas con
los datos de tu bróker en vez de discutirlas.

**Candidata 1 — Compresión + volumen (la mejor de las pruebas)**

```
Estrategia            = EST_COMPRESION
Compresion_Velas      = 12
Compresion_MaxATR     = 3.0
Filtro_Volumen        = true
Volumen_Minimo_Ratio  = 1.3
Filtro_Tendencia      = false
TipoSalida            = SAL_SOLO_TRAILING
SL_ATR                = 1.5
Usar_Breakeven        = true    Breakeven_En_R  = 1.0
Usar_Trailing         = true    Trailing_ATR    = 2.0
Riesgo_Pct            = 0.5
```

**Candidata 2 — Supertrend como filtro, no como señal**

```
Estrategia            = EST_COMPRESION
Filtro_Supertrend     = true     (ST 10 / 1.4)
Filtro_TF_Superior    = true     TF_Superior = PERIOD_D1
```

**Candidata 3 — Tu idea completa (patrón + Supertrend + volumen)**

Las tres cosas a la vez. Da pocas operaciones, así que hay que mirar si quedan
suficientes para que el resultado signifique algo (menos de 100 no dice nada).

**Candidata 4 — Supertrend puro, para tener la referencia**

```
Estrategia            = EST_SUPERTREND_GIRO
TipoSalida            = SAL_SENAL_CONTRARIA
```

**Candidata 5 — Cruce EMA 19, para descartarlo con datos propios**

```
Estrategia            = EST_CRUCE_EMA     EMA_Rapida = 19
Filtro_Tendencia      = true              EMA_Lenta  = 200
TipoSalida            = SAL_SOLO_TRAILING
```

### Cómo se prueba (importante hacerlo bien)

1. Probador de Estrategias, modelado **"Cada tick basado en ticks reales"**.
2. Periodo: **2023–2025 para ajustar, 2026 para comprobar**. Nunca mirar 2026
   hasta tener la configuración cerrada.
3. Un símbolo cada vez. Si solo funciona en uno, es casualidad.
4. **Mínimo 100 operaciones** en cada periodo. Con menos, el resultado es ruido.
5. Mirar, por este orden: beneficio esperado por operación, número de
   operaciones, máxima racha de pérdidas y máximo descenso del capital.
6. Repetir con la comisión y el spread reales de tu bróker, no los de demo.
7. Lo que pase la comprobación va a **demo un mes** antes de tocar un fondeo.

### Señal de alarma

Si una configuración necesita que los parámetros estén exactamente en 10 y 1,4 y
deja de funcionar con 11 y 1,5, no es una estrategia: es un ajuste a la
casualidad. Una buena configuración funciona parecido en un rango de valores.

---

## 4. Qué se arregló en el servidor (diciembre 2026)

Auditoría del circuito completo. Todo esto estaba en producción:

**Órdenes que salían rotas o desprotegidas**

- El stop y el objetivo se leían de donde no estaban (`tecnico["sl"]` en vez de
  `tecnico["ejecucion"]["sl"]`): **cada orden salía al mercado con SL y TP a
  cero**. Arreglado, y ahora una entrada sin stop válido no sale de la función.
- Los precios se redondeaban a 2 decimales para todos los activos: en EURUSD,
  una entrada de 1,16877 se convertía en 1,17 y el stop podía quedar al otro
  lado del precio. Ahora los decimales se deciden por activo (5 en divisas, 3 en
  yenes, 2 en oro).
- El experto recibía el ticker de la web (`EURUSD=X`) y buscaba ese símbolo en
  el terminal, donde se llama `EURUSD`. Añadida la traducción en los dos
  sentidos, con soporte de sufijo de bróker.
- El texto explicativo de la señal llevaba corchetes (`[Bot Auto]`) y el puente
  viejo partía el JSON por el primer `]`: **las órdenes se perdían y el servidor
  ya las había marcado como enviadas**. Ahora se limpian los corchetes y el
  lector del experto nuevo no depende de ellos.
- Las órdenes no caducaban: una entrada calculada hacía horas se enviaba igual,
  con el stop de entonces. Ahora caducan a los 20 minutos (configurable).

**El bot abriendo de más**

- Con posición abierta y la IA diciendo "mantener", la función de gestión
  devolvía `None`, el ciclo lo interpretaba como "no había nada" y seguía hasta
  abrir otra entrada. **Tres ciclos, tres posiciones, el triple del riesgo
  configurado.** Ahora, mientras haya posición viva de este bot, el ciclo
  termina ahí.
- Las posiciones se buscaban solo por símbolo, sin mirar el magic: el bot
  gestionaba (y podía cerrar) operaciones abiertas a mano por el usuario. Ahora
  filtra por magic, y si hay algo abierto que no es suyo, no abre encima.

**Modos de ejecución**

- El modo automático **ignoraba el veto de la IA y ejecutaba igualmente** una
  señal RECHAZADA. Ahora el veto manda en los tres modos: sin aprobación no se
  abre nada. "Automático" significa que no tienes que confirmar tú cada orden,
  no que se salte el filtro.
- El modo manual sí mandaba órdenes de cierre y de ajuste de stop al terminal.
  Ahora en manual el bot no toca el mercado ni para cerrar: solo avisa.

**Avisos**

- Toda señal iba al chat de Telegram global del sitio y por correo a **todos**
  los suscriptores. Ahora va solo al dueño del bot y por los canales que él
  elija (telegram / email / ambos / ninguno).

**Seguridad**

- Los endpoints del bot y del puente MT5 estaban **todos abiertos**: cualquiera
  que conociese la URL podía activar un bot, cambiarle el riesgo, forzar un
  ciclo o vaciar la cola de órdenes del experto. Ahora hace falta sesión
  iniciada, cada bot tiene dueño, y el experto se identifica con una clave
  (`MT5_EA_KEY`).
- El cliente del navegador apuntaba a `http://localhost:8000`, que en el
  navegador del usuario es su propio ordenador. Corregido a mismo origen, con
  cookie de sesión.

**Otros**

- El lector de la decisión de la IA fallaba con tildes (`DECISIÓN`), con
  negritas (`**DECISION**`) y con separadores de miles (`1.234,50`): devolvía
  "error" y la posición se quedaba sin gestionar. Reescrito.
- Un stop rechazado por las reglas duras no actualizaba `last_analysis`, así que
  se volvía a consultar a la IA **cada minuto**. Arreglado.
- Acciones como OPEN, SOLV o ICPT se clasificaban como criptomonedas (terminan
  en un token conocido). Corregida la detección.
- Faltaban cuatro rutas en la configuración de Next (`/api/mis-alertas`,
  `/api/telegram-usuario`, `/api/user-data`, `/api/cartera`): daban 404 en
  producción.

---

## 5. Configuración necesaria en el servidor

En el `.env` del backend:

```
MT5_EA_KEY=<una cadena larga al azar, la misma que en el parámetro Clave_EA del experto>
MT5_SYMBOL_SUFFIX=        # sufijo del bróker si lo hay: ".m", "pro", etc.
MT5_SIGNAL_TTL_MIN=20     # minutos antes de que caduque una orden pendiente
```

En el terminal: **Herramientas › Opciones › Asesores Expertos › Permitir
WebRequest**, y añadir `https://avizorchart.dev`.

Mientras siga puesta la contraseña de acceso temporal del sitio, el experto no
podrá llegar al servidor desde fuera: hay que quitarla o dar una excepción para
`/api/mt5/` antes de probar el puente.

---

## 6. La sección AvizorBot de la web

Antes era una maqueta entera: las cuatro tarjetas, el P&L, el historial y el
botón de guardar eran datos inventados en el propio archivo. Ahora está
conectada al servidor.

**Qué hace cada cosa**

| En la pantalla | Qué pasa de verdad |
|---|---|
| Buscar instrumento + «Guardar y activar» | Crea el bot (`POST /api/bot/activate`) con la temporalidad, el riesgo, el modo y los canales del editor |
| Botón ACTIVO / PARADO | Pausa o reanuda **todos** tus bots (`POST /api/bot/todos/pausar`) |
| Indicador MT5 | Si el experto no manda pulso hace más de 60 s, avisa: el bot analizará pero no podrá ejecutar |
| Tarjetas | Un bot cada una, con la posición real del terminal y su P&L si la hay |
| Rayo | Fuerza un ciclo de análisis ahora, sin esperar al cierre de vela |
| ❚❚ / ▶ | Pausa o reanuda ese bot concreto |
| ✕ | Detiene el bot. Se niega si hay posición abierta |
| «Esperando tu confirmación» | Convierte la señal en orden real (`POST /api/bot/senal/{id}/confirmar`), revalidando el stop |
| Actividad reciente | El historial real de los bots, no texto de ejemplo |
| Guardar configuración | `PUT /api/bot/config` y aplica los cambios a los bots ya activos |

**Topes que el editor no puede saltarse.** Lo que se escriba por encima se
recorta en el servidor y te lo dice en la actividad: riesgo máximo 2% por
operación, pérdida diaria máxima 10%, drawdown total máximo 20%, 10 posiciones,
50 operaciones al día, y **mínimo 120 segundos** en mercado por operación
(muchas firmas prohíben menos de 2 minutos). Apretar sí se puede: 0,25% de
riesgo se respeta tal cual.

**Confirmación manual.** Una señal en espera caduca a los 45 minutos. Pasado ese
rato se rechaza en vez de enviarse, porque el precio ya no es el que se analizó.
Antes de enviarla se vuelve a comprobar el stop y que no haya ya una posición
abierta en ese instrumento.

**Las reglas de la firma viajan al experto.** El experto lee
`GET /api/mt5/config-ea` cada 5 minutos y se queda con **lo más estricto** entre
sus propios parámetros y lo configurado en la web. La web puede apretar (bajar
el riesgo, reducir el límite diario) pero nunca aflojar. Si la web no contesta,
el experto sigue protegido por sus parámetros, exactamente igual que si
trabajara solo.

---

## 7. Lo que queda

- [ ] Probar las cinco candidatas en el Probador con datos del bróker.
- [ ] Un mes de demo de lo que pase la prueba.
- [ ] Quitar la contraseña de acceso temporal (o dar excepción a `/api/mt5/`)
      para que el experto pueda hablar con el servidor desde fuera.
- [ ] `AvizorBridge.mq5` queda obsoleto: `AvizorBot.mq5` 2.0 hace las dos cosas.
      No borrarlo hasta confirmar que nadie lo tiene puesto en un terminal.

**Nada de esto se anuncia como rentable a ningún usuario hasta que haya un mes
de demo con resultados reales.**

---

## 8. Comprobaciones que pasan ahora mismo

No son promesas, son pruebas que se ejecutan:

- Traducción de símbolos: `EURUSD=X→EURUSD`, `GC=F→XAUUSD`, `^GSPC→SP500`,
  `BTC-USD→BTCUSD`, y `EURUSD == EURUSD.m` (sufijo de bróker).
- Categorías: `OPEN`, `SOLV` e `ICPT` vuelven a ser acciones, no criptomonedas.
- Decimales: `EURUSD` 5, `USDJPY` 3, `XAUUSD` 2, acciones 2. `1.168773` ya no
  se convierte en `1.17`.
- Lector de la decisión de la IA: entiende `DECISIÓN`, `**DECISION**`,
  `` `DECISION` ``, `MOVER SL`, `1.234,50` y `1,234.50`.
- Barrera de entradas: se bloquean las órdenes sin stop, con el stop del lado
  equivocado, con el stop pegado al precio y con el objetivo del revés.
- Topes de configuración: 50% de riesgo → 2%, 5 segundos → 120, 500 posiciones
  → 10.
- Temporalidades: 6H, 8H y 12H ya descargan velas horarias reagrupadas. **Antes
  devolvían velas diarias sin avisar**: creías analizar en 6 horas y analizabas
  en diario.
