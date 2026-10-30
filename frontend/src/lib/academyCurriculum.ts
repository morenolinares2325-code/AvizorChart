export interface AcademyLesson {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  body: string;
}

export interface AcademyModule {
  id: string;
  level: "base" | "intermedio" | "avanzado";
  title: string;
  blurb: string;
  lessons: AcademyLesson[];
}

export const ACADEMY_MODULES: AcademyModule[] = [
  {
    id: "fundamentos",
    level: "base",
    title: "Fundamentos y microestructura",
    blurb: "Cómo se forma el precio, qué cuenta cada vela y cómo leer intención antes de mirar indicadores.",
    lessons: [
      {
        id: "f1",
        title: "Subasta continua y el libro de órdenes",
        minutes: 18,
        summary: "El precio es el último acuerdo entre compradores y vendedores, no una predicción.",
        body: `Objetivo: entender que cada tick es un acuerdo y que la vela resume esa subasta en el tiempo.

Qué es una subasta continua
En bolsas y futuros líquidos no hay “precio justo” fijo: hay ofertas (bid) y demandas (ask). Cuando alguien cruza el spread a mercado, consume liquidez pasiva y el último precio se actualiza. Eso es agresión. Las órdenes limitadas en el libro son intención pasiva hasta que las ejecutan.

Anatomía de la vela
• Apertura: precio al inicio del intervalo (quién controlaba al abrir).
• Cierre: veredicto del tramo (compradores o vendedores ganaron el cierre).
• Máximo y mínimo: rechazos extremos; las mechas muestran dónde el mercado no aceptó precio.
• Cuerpo amplio + cierre cerca del máximo: demanda dominante en el intervalo.
• Mecha superior larga + cierre bajo: oferta absorbió compras (rechazo alcista).

Libro vs tape (aunque solo veas velas)
El DOM muestra dónde está la liquidez esperando. El tape muestra quién actúa ya. En AvizorChart trabajas con OHLCV: el cierre es el veredicto y el volumen es el peso del jurado. Sin volumen relativo, una vela grande puede ser ruido de baja participación.

Ejercicio en Mega Gráfico
1. Elige un activo líquido (índice o mega cap).
2. Marca 10 velas seguidas y anota: ¿cierre en tercio superior, medio o inferior del rango?
3. Cruza con volumen vs media de 20 periodos: ¿las velas “decisivas” tienen volumen?

Errores típicos
• Operar el color de la vela sin mirar dónde cerró dentro del rango.
• Ignorar volumen en rupturas (muchas falsas rupturas son bajo volumen).
• Confundir mecha con “reversión automática”; hace falta contexto de nivel y estructura.

Checklist antes de cualquier indicador
¿Quién ganó el cierre? ¿El rango fue normal o anómalo? ¿El volumen confirma la intención? Si no puedes responder en una frase, espera.`,
      },
      {
        id: "f2",
        title: "Timeframes y alineación",
        minutes: 16,
        summary: "El marco superior define el clima; el inferior define el disparo y el stop.",
        body: `Objetivo: dejar de operar el mismo gráfico para todo y usar alineación multi-timeframe con reglas claras.

Roles de cada marco
• Contexto (D1, H4): tendencia, rango mayor, zonas institucionales, eventos de calendario.
• Ejecución (H1, M15, M5): entrada, stop estructural, gestión parcial.
• No uses M1 para decidir dirección de swing; úsalo solo si tu playbook lo exige scalping explícito.

Regla de alineación Avizor
Si H4/D1 es alcista, busca compras en retrocesos (discount), no persigas máximos del día en M5 salvo playbook de momentum documentado. Si D1 es bajista, las compras en M15 son contra-tendencia: deben etiquetarse como tal y con size reducido.

Proceso en tres pasos
1. En D1: ¿HH/HL o LH/LL o rango? Dibuja el último swing inválido.
2. En H1: ¿pullback a zona o ruptura? ¿Hay compresión previa?
3. En M15: disparo concreto; SL bajo/ sobre estructura, no bajo un número redondo.

Sesiones y liquidez
Apertura de Londres y Nueva York suelen expandir rango y volumen. En Asia muchos activos comprimen. Ajusta expectativas: un breakout en Asia con bajo volumen en EURUSD falla más a menudo que en overlap Londres-NY.

Errores típicos
• RSI sobreventa en M5 mientras D1 cae en cascada (catching a falling knife).
• Cambiar de timeframe después de entrar para “justificar” la posición.
• Stop calculado en M5 pero tesis basada en H4 sin coherencia de distancia.

Ejercicio
Abre split de dos paneles (si disponible) o alterna D1 → H1 → M15. Escribe una sola frase de sesgo y una de invalidación antes de marcar un indicador.`,
      },
      {
        id: "f3",
        title: "Volumen, rango y calidad de vela",
        minutes: 17,
        summary: "Rango, volumen y posición del cierre definen si una vela merece acción.",
        body: `Objetivo: leer calidad de participación y usar ATR como unidad de riesgo, no como señal mágica.

Matriz rango × volumen × cierre
• Rango alto + volumen alto + cierre en extremo: iniciativa real (breakaway o continuación).
• Rango alto + volumen bajo: sospecha de liquidez fina o stop hunt sin follow-through.
• Rango bajo + volumen decreciente: compresión; prepara plan A/B (ruptura o falso rompimiento).
• Rango bajo + pico de volumen sin desplazamiento: absorción (alguien pasivo está comiendo agresión).

ATR como unidad de riesgo
Si el ATR diario es 2% y pones stop 0,3%, estás dentro del ruido. Regla práctica: stop estructural suele estar entre 0,5× y 1,2× ATR del marco de ejecución, según activo y playbook. El size se ajusta a la distancia, no al revés.

Volumen relativo
Compara volumen de la vela señal con media móvil de volumen (20–50). Un patrón sin volumen relativo por encima de 1,0–1,2 en rupturas es filtro negativo.

En AvizorChart
Activa volumen en el panel inferior. Usa medias (SMA/EMA de volumen si las tienes) o compara visualmente. Cruza con Auto-SR o niveles dibujados: rechazo en nivel + volumen = mayor peso.

Errores típicos
• Entrar en el centro de una caja de compresión “porque va a explotar”.
• Ampliar stop hasta que “quepa” el size deseado.
• Ignorar que en cripto y small caps el volumen puede ser errático por exchanges.

Checklist de calidad
¿La vela señal expande rango vs las 5 anteriores? ¿Volumen por encima de la media? ¿Cierre confirma dirección? Tres “sí” antes de arriesgar 1R.`,
      },
    ],
  },
  {
    id: "precio",
    level: "base",
    title: "Acción del precio y estructuras",
    blurb: "Swings, rupturas, retests y fallos: la estructura manda más que cualquier oscilador.",
    lessons: [
      {
        id: "p1",
        title: "Estructura de mercado: HH, HL, LH, LL",
        minutes: 20,
        summary: "La tendencia es una secuencia de extremos confirmados, no la pendiente de una media.",
        body: `Objetivo: marcar swings de forma consistente y detectar cambio de carácter (CHoCH) con criterios objetivos.

Definiciones operativas
• Tendencia alcista: higher highs (HH) y higher lows (HL).
• Tendencia bajista: lower highs (LH) y lower lows (LL).
• Rango: extremos horizontales sin progresión clara.

Regla de swing fija
Ejemplo: un máximo es swing high si tiene al menos 3 velas a la izquierda y 3 a la derecha con máximos más bajos (ajusta a tu activo, pero no cambies la regla intra-sesión). Sin regla fija, dibujas lo que quieres ver.

CHoCH vs liquidez
CHoCH: ruptura del último HL en tendencia alcista (o LH en bajista) con cierre y aceptación, no solo mecha. Un barrido de liquidez puede parecer CHoCH y revertir: diferencia = cierre fuera + retest fallido o continuación.

Stop estructural
En compra tras HL, el SL lógico está bajo el HL que invalida la secuencia alcista, no bajo la mecha más cercana si eso deja la estructura viva.

Práctica en simulador / Replay Lab
Antes de BUY: señala en voz alta el último swing que invalida la idea. Ese punto define 1R. Si 1R es mayor al 1% de cuenta permitido, reduces size o cancelas.

Errores típicos
• Llamar tendencia a tres velas verdes consecutivas.
• Mover el swing para evitar admitir que la tesis murió.
• Operar contra D1 porque M5 “hizo un giro”.`,
      },
      {
        id: "p2",
        title: "Soporte, resistencia y el retest",
        minutes: 18,
        summary: "Los niveles son zonas de memoria del mercado; el retest filtra falsos breakouts.",
        body: `Objetivo: operar zonas con historial de aceptación y preferir retests sobre persecución de rupturas.

Cómo nace un nivel
1. Descubrimiento: primera reacción.
2. Confirmación: segundo toque con rechazo.
3. Decisión: tercer toque suele romper o generar falso rompimiento violento.

Zona vs línea
Dibuja franjas (rango de velas previas), no hilos. El mercado respeta áreas. En AvizorChart usa herramientas de dibujo o Auto-SR como guía, no como verdad absoluta.

Retest vs breakout chase
Breakout limpio: cierre fuera + volumen + retest a la frontera como soporte/resistencia invertido. Entrada en retest con stop dentro de la caja suele mejorar R:R vs entrar en la vela de ruptura.

Ruptura fallida (trap)
Precio supera máximo, activa stops, cierra otra vez dentro del rango: liquidez cazada. Playbook contrarian solo con confirmación de cierre y stop más allá del extremo barrido.

Errores típicos
• Stop exactamente en el otro lado del nivel obvio (pool de stops).
• Operar cada toque sin esperar rechazo (vela de confirmación).
• Olvidar timeframe: un nivel M15 puede ser ruido en D1.

Checklist retest
¿Hubo cierre fuera antes? ¿Retest con mecha y cierre a favor? ¿SL invalida estructura, no solo la mecha? ¿R planificado ≥ 1,5R al primer objetivo?`,
      },
      {
        id: "p3",
        title: "Huecos, desequilibrios y FVG",
        minutes: 19,
        summary: "Los imbalances son ineficiencias de subasta; úsalos como confluencia, no como religión.",
        body: `Objetivo: identificar FVG (fair value gaps) y combinarlos con tendencia y liquidez.

Definición práctica FVG
En tres velas consecutivas, cuando el mínimo de la vela 1 queda por encima del máximo de la vela 3 (alcista), hay un hueco sin negociación equilibrada. El mercado a veces regresa a “rellenar” parcialmente esa ineficiencia.

Cómo usarlo bien
• Imán en dirección de la tendencia mayor (comprar discount en FVG alcista en tendencia alcista).
• Confluencia: FVG + HL + nivel de volumen o POC si lo usas.
• No exigir relleno al 100%; muchos solo mitigan el 50% del gap.

Cómo usarlo mal
• Entrar solo porque “hay FVG” sin estructura.
• Stop dentro del gap sin margen estructural.
• Operar FVG en contra de noticia de alto impacto.

Gestión
Entrada parcial en mitad del gap, stop bajo el swing que invalida. Objetivo: máximo previo o siguiente desequilibrio en dirección de la tesis.

En AvizorChart
Puedes dibujar rectángulos en la zona del gap. Si usas indicadores personalizados, documenta en tu playbook qué TF define el FVG válido.

Errores típicos
• Etiquetar cualquier salto de precio como FVG institucional.
• Ignorar que en gaps de fin de semana (acciones) la apertura ya repricea el hueco.`,
      },
    ],
  },
  {
    id: "patrones",
    level: "intermedio",
    title: "Patrones, detonación y confluencia",
    blurb: "Compresiones, velas de rechazo y calendario económico como filtros de calidad.",
    lessons: [
      {
        id: "t1",
        title: "Compresiones: triángulos, banderas, canales",
        minutes: 18,
        summary: "La energía se acumula cuando el rango se estrecha y el volumen se seca.",
        body: `Objetivo: preparar dos escenarios antes de la ruptura y exigir calidad en la vela de detonación.

Señales de compresión
• ATR descendente varias sesiones.
• Máximos descendentes + mínimos ascendentes (triángulo) o canal paralelo (bandera).
• Volumen decayendo hacia el vértice.

Plan A / Plan B
A) Ruptura con cierre, volumen expandido y retest.
B) Falso rompimiento y vuelta al centro del patrón → operar hacia el lado opuesto o flat.

Vela de detonación
Debe expandir rango vs promedio reciente y mostrar cierre cerca del extremo direccional. Sin volumen, asume fake hasta nuevo cierre.

Medición objetivo
Altura del patrón proyectada desde el punto de ruptura (técnica clásica). Úsala como TP2; TP1 en 1R para asegurar estadística.

Errores típicos
• Entrar en la mitad del patrón (peor R:R y sin confirmación).
• Operar el tercer fake del mismo nivel sin reducir size.
• Olvidar que en rangos macro los “triángulos” duran semanas: baja frecuencia, misma paciencia.

Replay Lab
El evaluador penaliza entradas sin compresión previa cuando declaras playbook de ruptura. Alinea etiqueta del trade con lo que realmente hiciste.`,
      },
      {
        id: "t2",
        title: "Patrones de vela con contexto",
        minutes: 16,
        summary: "Pin bar, engulfing e inside bar solo valen junto a nivel y volumen.",
        body: `Objetivo: filtrar patrones de vela con ubicación, confirmación y riesgo acotado.

Pin bar / martillo
Mecha larga, cuerpo pequeño, cierre en tercio superior (alcista). Válido en soporte en tendencia alcista o tras barrido de liquidez. Inválido en mitad de rango.

Engulfing
Cuerpo actual envuelve el anterior. Fuerza si cierra más allá del nivel y volumen sube. Débil si ocurre en consolidación sin nivel.

Inside bar
Compresión; operas ruptura del padre, no la dirección del inside en sí.

Checklist de cuatro preguntas
1. ¿Dónde está (nivel/zona)?
2. ¿Quién ganó el cierre y con qué volumen relativo?
3. ¿Stop estructural cabe en tu % de riesgo?
4. ¿Marco superior alineado?

Si el stop “técnico” exige 3% de cuenta, no hay patrón: hay ego. Reduce size o espera mejor entrada.

Errores típicos
• Catálogo de velas japonesas sin mapa de niveles.
• Entrar en la apertura siguiente sin confirmar que no hay gap en contra.`,
      },
      {
        id: "t3",
        title: "Filtro de calendario",
        minutes: 14,
        summary: "Datos macro amplían spread y invalidan edges de pocos ticks.",
        body: `Objetivo: proteger capital alrededor de eventos de alto impacto y ajustar expectativas.

Eventos típicos
NFP, CPI, PCE, FOMC, decisiones BCE, earnings de mega caps si operas acciones. Ventanas de 30–60 minutos antes y después: volatilidad impredecible.

Qué hacer
• Flat antes del dato si no tienes playbook específico de noticia.
• Si operas noticia: size mínimo, stop más amplio, objetivo corto, sin martingala.
• Revisa calendario al inicio de sesión (pestaña Noticias / fuentes externas).

Slippage mental
Aunque el simulador no modele slippage extremo, imagina stop 8 ticks con spread 12 en el print: el trade nació mal. En forex majors el spread suele normalizarse fuera de noticias.

Errores típicos
• Mantener swing de días atrás sin recalcular riesgo post-dato.
• Interpretar una vela de noticia como patrón clásico al día siguiente sin contexto.`,
      },
    ],
  },
  {
    id: "institucional",
    level: "intermedio",
    title: "Flujos institucionales y liquidez",
    blurb: "Stops agrupados, order blocks y zonas premium/discount explicados sin misticismo.",
    lessons: [
      {
        id: "i1",
        title: "Liquidez: equal highs y pools de stops",
        minutes: 20,
        summary: "El mercado suele visitar zonas donde hay órdenes obvias antes del movimiento direccional.",
        body: `Objetivo: dejar de colocar stops donde el gráfico “grita” liquidez retail.

Equal highs / equal lows
Dos o más toques al mismo precio crean imán. Los stops de breakout traders se apilan justo beyond. Algoritmos y desks pueden empujar precio a barrer esos pools antes de revertir o acelerar (depende del contexto mayor).

Dónde NO poner el SL
Un tick detrás del máximo evidente de M5. Mejor: más allá del swing que invalida tu tesis, aceptando mayor distancia y menor size.

Inducement vs continuación
Tras barrido + cierre de vuelta dentro del rango: posible trap. Tras barrido + retest y continuación con volumen: posible iniciativa real hacia siguiente pool.

Práctica
Marca equal highs en H1. Observa en M15 qué ocurre en el barrido: ¿cierre de vuelta o aceptación arriba? Anota tres casos en tu diario.

Errores típicos
• Creer que “siempre” revierte tras barrido (trend days siguen barriendo en cadena).
• Size grande porque “el stop está cerca del nivel”.`,
      },
      {
        id: "i2",
        title: "Order blocks y zonas de origen",
        minutes: 18,
        summary: "Zona de la última vela contraria antes de un impulso fuerte; requiere confluencia.",
        body: `Objetivo: usar order blocks como zonas de mitigación, no como rectángulos arbitrarios.

Identificación
En impulso alcista violento, la última vela bajista (o down-close) antes del movimiento marca zona de origen. El precio a menudo regresa a mitigar oferta antes de continuar.

Validación
• Debe existir desplazamiento claro después (romper estructura local).
• Debe alinear con tendencia mayor o con barrido previo.
• Entrada en mitigación con rechazo (pin, engulfing, CHoCH en LTF).

Invalidación
Cierre sostenido a través del bloque con volumen en contra de tu dirección.

Errores típicos
• Marcar cada vela roja en uptrend como “OB”.
• Stop dentro del bloque sin margen.
• Operar bloques en gráficos ilíquidos donde el concepto pierde sentido.

Frase de tesis
“Compro mitigación de OB en discount tras barrido de liquidez en H1, stop bajo HL, objetivo previous high.” Si no suena así de claro, no operes.`,
      },
      {
        id: "i3",
        title: "Premium / discount y el equilibrio",
        minutes: 16,
        summary: "Compra en mitad barata del swing en tendencia alcista; evita perseguir en premium.",
        body: `Objetivo: ubicar precio dentro del rango del último impulso para mejorar R:R.

Construcción del rango
Toma swing low a swing high del impulso relevante (marco de ejecución). 50% es equilibrio. Por encima: premium (caro). Por debajo: discount (barato).

Reglas prácticas
• Tendencia alcista: prioriza longs en discount o en equilibrio con confirmación; shorts solo contrarian rápidos.
• Tendencia bajista: prioriza shorts en premium.

Integración con indicadores
RSI sobreventa en premium en downtrend no es compra automática. RSI en discount en uptrend con estructura intacta tiene más sentido como confluencia, no como disparo único.

Errores típicos
• Comprar breakout en premium sin partial ni plan de add.
• Ignorar que en tendencias fuertes el precio “viaja” en premium mucho tiempo (momentum playbook distinto).`,
      },
    ],
  },
  {
    id: "riesgo",
    level: "intermedio",
    title: "Gestión de riesgo y tamaño",
    blurb: "R-multiples, drawdown, correlación: el size es la estrategia real.",
    lessons: [
      {
        id: "r1",
        title: "Riesgo fijo por idea",
        minutes: 18,
        summary: "Primero distancia al stop; después contratos. Nunca al revés.",
        body: `Objetivo: calcular size de forma mecánica y eliminar negociación emocional del riesgo.

Fórmula base
Riesgo en $ = Cuenta × (% riesgo / 100).
Size = Riesgo en $ / |Entrada − Stop| (ajusta por valor del tick/contrato en futuros/forex).

Ejemplo
Cuenta 10.000 €, riesgo 0,75% → 75 €. Entrada 100, stop 97 → 3 €/acción → 25 acciones.

Reglas Avizor / simulador
Define SL antes de BUY. Si el SL estructural excede tu % máximo, reduces size o no operas. No acerques el stop artificialmente.

Riesgo por sesión y semana
• Máx. diario: 2R pérdida → stop trading.
• Máx. semanal: 6R → revisión obligatoria del plan.

Errores típicos
• “Necesito 10 contratos” y luego buscar stop.
• Mismo size en activos con volatilidad distinta.
• No contar comisiones y spread en el R real.`,
      },
      {
        id: "r2",
        title: "R:R, expectativa y series de pérdidas",
        minutes: 17,
        summary: "Winrate bajo sobrevive con R medio alto; la racha no cambia la matemática.",
        body: `Objetivo: pensar en distribuciones, no en el próximo trade.

Expectativa
E = (Winrate × Avg Win) − (Lossrate × Avg Loss).
Sistema con 40% acierto y avg win 2R, avg loss 1R → E = 0,4×2 − 0,6×1 = +0,2R por trade.

Gestión de rachas
Cinco pérdidas seguidas con 50% winrate es normal a largo plazo. Respuesta correcta: size constante o recorte 25–50%. Incorrecta: martingala o “doblar para recuperar”.

Parciales
Tomar 1R en parte de la posición reduce varianza psicológica y financia stops a breakeven si tu playbook lo permite. Documenta reglas antes, no en caliente.

Replay Lab
El veredicto es la sesión completa: suma de R, no una sola operación heroica.

Errores típicos
• Mover TP lejos “porque se siente bien” sin estadística.
• Cambiar reglas tras un big win (sobreconfianza).`,
      },
      {
        id: "r3",
        title: "Correlación y sobreexposición",
        minutes: 15,
        summary: "Varias posiciones en el mismo factor son una sola apuesta grande.",
        body: `Objetivo: tratar el portfolio como presupuesto de riesgo por factor, no por ticker.

Correlación clásica
Semiconductores (NVDA, AMD, SMH), big tech (QQQ, AAPL, MSFT), petróleo (XLE, USO, CVX). Tres trades “distintos” del mismo sector pueden triplicar riesgo real.

Forex
EURUSD y GBPUSD comparten componente USD; USDJPY puede diverger por BoJ. Cuenta exposición neta en dólares.

Cómo gestionarlo
• Máx. 1–2 trades por factor por sesión.
• Si ya arriesgas 1% en SMH, el siguiente semiconductore solo 0,25% o ninguno.

Errores típicos
• Diversificar símbolos sin diversificar factores.
• Ignorar beta del mercado en earnings season.`,
      },
    ],
  },
  {
    id: "psico",
    level: "avanzado",
    title: "Psicología y proceso",
    blurb: "Sesgos, diario y ritual de sesión: convertir emoción en procedimiento.",
    lessons: [
      {
        id: "y1",
        title: "Sesgos que quiebran cuentas",
        minutes: 18,
        summary: "FOMO, revenge y confirmación: el edge muere en el clic impulsivo.",
        body: `Objetivo: nombrar el sesgo antes de actuar y usar checklist como fricción útil.

FOMO (fear of missing out)
Entras tarde porque el movimiento “ya va”. Suele colocarte en premium con stop pobre. Antídoto: “Perdí el tren; habrá otro setup en 24h.”

Revenge trading
Tras pérdida, aumentas size o frecuencia para “recuperar”. Rompe expectativa matemática. Antídoto: pausa 15 min, caminar, límite diario duro.

Confirmation bias
Solo ves indicadores que apoyan tu idea. Antídoto: escribe el caso contrario en una línea antes de entrar.

Checklist pre-clic (20 segundos)
Sesgo mayor, nivel, patrón, SL, 1R en $, objetivo, emoción (0–10). Si emoción > 7, no operes.

Profesor / Replay Lab
Existe para obligarte a verbalizar tesis. No es teatro: es registro de proceso.

Errores típicos
• Operar para sentirte productivo.
• Confundir actividad con edge.`,
      },
      {
        id: "y2",
        title: "Diario, etiquetas y revisión semanal",
        minutes: 16,
        summary: "Sin etiquetas no hay estadística; sin estadística solo hay historias.",
        body: `Objetivo: construir base de datos personal de setups con R real.

Campos mínimos por trade
Fecha, activo, TF, setup (pullback/breakout/trap), dirección, entrada, SL, TP plan, R plan, R real, error sí/no, emoción, captura.

Etiquetas útiles
Alineación multi-TF, con noticia, fuera de horario, parcial tomado, stop movido (sí/no).

Revisión semanal (30 min)
1. Sum R por setup.
2. Mata setups con expectativa negativa tras 20+ trades.
3. Refuerza uno solo para el mes siguiente.

Panel simulador
Wins/losses coloreados son tu primer diario automático. Exporta notas a tu sistema externo si quieres backup.

Errores típicos
• Narrar trades en lugar de medirlos.
• Cambiar setup label post-hoc para no admitir error.`,
      },
      {
        id: "y3",
        title: "Ritual de sesión",
        minutes: 14,
        summary: "Calentamiento, ejecución y apagado consciente.",
        body: `Objetivo: separar vida personal del modo operador.

Antes (10–15 min)
• Calendario macro y earnings.
• Sesgo D1/H4 por activo watchlist.
• Niveles clave dibujados.
• Riesgo máximo diario escrito.

Durante
• Una idea activa; alertas en AvizorChart si las usas.
• No scrollear noticias en cada vela roja.

Después
• Captura del trade ganador/perdedor.
• Etiqueta y cierra plataforma.
• “Cerrar sesión” en Replay Lab entrena el apagado.

Errores típicos
• Operar desde móvil sin plan.
• Revisar PnL tick a tick (refuerza amígdala, no corteza prefrontal).`,
      },
    ],
  },
  {
    id: "playbooks",
    level: "avanzado",
    title: "Playbooks y metodologías avanzadas",
    blurb: "Tres plantillas de ejecución listas para practicar en simulador con reglas cerradas.",
    lessons: [
      {
        id: "m1",
        title: "Playbook A — Pullback en tendencia",
        minutes: 20,
        summary: "Comprar HL en discount con stop bajo el swing que invalida.",
        body: `Contexto
D1/H4 alcista (HH/HL). No aplicar en rangos sin dirección clara.

Condiciones
1. Retroceso a discount (50% del impulso o zona de soporte/H1).
2. Señal de rechazo (pin, engulfing) o CHoCH alcista en M15.
3. Volumen en señal ≥ media reciente.

Entrada / SL / TP
• Entrada en cierre señal o retest micro.
• SL bajo HL que rompe secuencia.
• TP1: 1R (parcial 30–50%).
• TP2: máximo previo o extensión 2R.

Invalidación
Cierre H1 bajo HL con rango expandido.

Errores
Comprar porque RSI 30 en downtrend D1. Perseguir sin pullback.

Práctica Replay Lab
Declara playbook A en voz alta antes de BUY; el evaluador comprueba coherencia SL/estructura.`,
      },
      {
        id: "m2",
        title: "Playbook B — Ruptura con aceptación",
        minutes: 19,
        summary: "Cierre fuera de compresión, retest y continuación; no perseguir la vela madre.",
        body: `Contexto
Compresión visible (bandera, triángulo, rango) con volumen secándose.

Condiciones
1. Cierre fuera del patrón con expansión de rango y volumen.
2. Retest a la frontera (soporte/resistencia invertido).
3. Rechazo en retest a favor de ruptura.

Entrada / SL / TP
• Entrada en retest o break-retest en LTF.
• SL dentro de la caja (invalidación = fallo de ruptura).
• TP1: 1R; TP2: proyección altura patrón.

Invalidación
Cierre de vuelta dentro de la caja tras retest.

Errores
Entrar en la vela de ruptura sin retest (slippage emocional). Operar tercer fake igual que el primero.

Filtros
Evita primera hora de sesión si spread anómalo; evita minutos de noticia.`,
      },
      {
        id: "m3",
        title: "Playbook C — Reversión tras barrido de liquidez",
        minutes: 21,
        summary: "Dejar que cacen stops ajenos; entrar cuando tu tesis se confirma con cierre.",
        body: `Contexto
Equal highs/lows en H1 o rango bien definido. Sesión con liquidez (Londres/NY).

Condiciones
1. Barrido del extremo (mecha más allá del pool).
2. Cierre de vuelta dentro del rango o CHoCH en LTF.
3. Señal de rechazo en M15.

Entrada / SL / TP
• Entrada en cierre señal o micro retest.
• SL más allá del extremo barrido (no dentro de la mecha mínima).
• TP1: lado opuesto del rango; TP2: extensión si trend day no se confirma.

Invalidación
Nuevo cierre más allá del barrido con volumen.

Errores
Operar cada mecha sin pool previo. Size grande porque “stop es corto” ignorando falsos barridos en trend.

Gestión psicológica
Este playbook genera FOMO inverso (“ya se fue”). Si pierdes entrada, espera reset del rango.`,
      },
    ],
  },
];

export const PSY_CAPSULES = [
  "El size es la estrategia. Si duele, es demasiado grande.",
  "No necesitas este trade. El mercado abre mañana.",
  "El stop no es una opinión. Es la invalidación de la tesis.",
  "FOMO es pagar prima por no tener un plan.",
  "Tres pérdidas seguidas no te deben un acierto.",
  "Si no puedes decir el R en voz alta, no pulses BUY.",
  "Operar aburrido es profesional. Operar emocionado es caro.",
  "El gráfico no te debe dinero. Tú le debes disciplina.",
  "Un TP movido por miedo no es gestión: es negociación con el ego.",
  "La liquidez obvia es cebo. No aparques el stop ahí.",
  "El marco mayor veta al menor. Siempre.",
  "Si el spread se come el stop, no hay edge.",
  "Cerrar en 1R no es cobardía. Es matemáticas.",
  "Revenge trading es donar expectancy.",
  "Escribe la tesis. Si no cabe en una frase, no es tesis.",
  "El mejor trade de la sesión puede ser no operar.",
];
