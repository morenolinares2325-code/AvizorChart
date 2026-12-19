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
      {
        id: "f4",
        title: "Spread, slippage y costes ocultos",
        minutes: 15,
        summary: "El precio que ves no es siempre el precio que pagas: comisión, spread y slippage se comen el edge.",
        body: `Objetivo: entender los costes reales de cada operación antes de calcular expectativa.

Qué es el spread
Diferencia entre el mejor precio de compra (bid) y de venta (ask). En forex majors suele ser de 1-2 pips en condiciones normales; en acciones de baja liquidez puede ser del 0,5% o más del precio. El spread es un coste que pagas en cada entrada y salida, aunque aciertes la dirección.

Slippage
Diferencia entre el precio esperado de tu orden y el precio real de ejecución. Aumenta con baja liquidez, alta volatilidad (noticias) y órdenes de mercado grandes relativas al libro.

Comisiones y costes de financiación
En CFDs y futuros con posiciones overnight, el swap o financiación diaria puede erosionar un sistema de baja frecuencia. Súmalo siempre al cálculo de R real, no solo al PnL bruto.

Cómo ajustar tu edge
• Resta spread + comisión estimada al objetivo de cada trade antes de medir expectativa.
• En activos de spread amplio, exige un objetivo mínimo de 2-3x ese spread para que el trade tenga sentido.
• Evita operar justo en la apertura de sesión si el spread se ensancha anómalamente.

Errores típicos
• Calcular R:R sobre precio teórico ignorando spread y comisión.
• Operar símbolos exóticos con spread variable sin comprobarlo antes.
• Usar stop muy ajustado en activos con spread habitual mayor que la distancia del stop.

Checklist
¿Conoces el spread típico del activo? ¿El objetivo cubre spread + comisión con margen? ¿Evitas la apertura con spread anómalo?`,
      },
      {
        id: "f5",
        title: "Tipos de órdenes y ejecución",
        minutes: 14,
        summary: "Market, límite y stop no son intercambiables: cada una cambia tu riesgo real de entrada.",
        body: `Objetivo: elegir el tipo de orden correcto según el contexto, no por costumbre.

Orden a mercado
Ejecuta inmediatamente al mejor precio disponible. Útil cuando la confirmación ya ocurrió y el coste de esperar supera el coste del slippage. Mal uso: perseguir un breakout ya extendido.

Orden límite
Fija el precio máximo de compra o mínimo de venta. Da control sobre el precio de entrada pero no garantiza ejecución. Ideal para entradas en retest o en zonas de discount/premium planificadas con antelación.

Orden stop de entrada
Se activa al cruzar un nivel, convirtiéndose en orden de mercado. Útil para entradas de ruptura confirmadas por cierre, evitando quedarte fuera si el movimiento no da tregua.

Stop loss y take profit
El SL siempre debe fijarse en el momento de abrir la posición, no "después de ver cómo va". El TP puede ser parcial (varias órdenes a distintos niveles) para asegurar R sin cerrar toda la posición.

En AvizorChart
Practica colocando SL/TP directamente arrastrando en el gráfico antes de pulsar BUY/SELL; el simulador exige ambos para abrir posición, igual que una cuenta real disciplinada.

Errores típicos
• Usar orden a mercado en activos de baja liquidez sin mirar el libro.
• Dejar el SL "mental" en vez de colocarlo en el sistema.
• Mover el TP más lejos en caliente porque "parece que sigue".`,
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
      {
        id: "p4",
        title: "Canales y líneas de tendencia",
        minutes: 16,
        summary: "Una línea de tendencia bien trazada es una hipótesis, no una ley; necesita al menos tres toques.",
        body: `Objetivo: trazar líneas de tendencia y canales con criterio objetivo y usarlos como zona, no como precisión milimétrica.

Construcción de la línea
Une al menos dos mínimos ascendentes (alcista) o dos máximos descendentes (bajista); un tercer toque con rechazo la confirma como válida. Con solo dos puntos, es especulación.

Canal paralelo
Traza una línea paralela a la tendencia principal desde el extremo opuesto. El canal define una zona de rotación: compras cerca de la línea inferior en canal alcista, ventas cerca de la superior, salvo ruptura.

Ruptura de canal vs falso quiebre
Un cierre claro fuera del canal con volumen sugiere cambio de régimen. Una mecha que toca fuera sin cierre sostenido suele ser ruido dentro del canal.

Ángulo y sostenibilidad
Canales muy verticales rara vez se sostienen; suelen preceder a una corrección brusca. Prefiere canales con pendiente moderada para planear entradas de continuación.

Errores típicos
• Redibujar la línea cada vez que el precio la rompe para que "siga funcionando".
• Tratar el toque de la línea como señal automática sin confirmación de vela.
• Ignorar que una línea de un timeframe inferior pierde validez frente a la estructura del marco superior.

Checklist
¿La línea tiene al menos tres toques? ¿El canal es coherente con el marco superior? ¿Esperaste confirmación de cierre antes de actuar en la línea?`,
      },
      {
        id: "p5",
        title: "Hombro-cabeza-hombro y dobles techos/suelos",
        minutes: 18,
        summary: "Los patrones de reversión mayores marcan agotamiento de tendencia, no un giro instantáneo.",
        body: `Objetivo: reconocer patrones de reversión clásicos y exigir ruptura de la línea clavicular antes de actuar.

Hombro-cabeza-hombro (HCH)
Tres máximos: el central (cabeza) más alto que los dos hombros, con una línea clavicular que une los mínimos entre ellos. La señal se confirma con el cierre por debajo de la clavicular, no con el segundo hombro por sí solo.

HCH invertido
Versión especular en suelos de mercado: cabeza más baja que los hombros, ruptura alcista de la clavicular con volumen como confirmación.

Doble techo / doble suelo
Dos máximos o mínimos similares con un valle o pico intermedio. La confirmación llega con el cierre más allá del punto intermedio, no con el segundo toque del extremo.

Objetivo de medición
Distancia de la cabeza (o del extremo) a la clavicular, proyectada desde el punto de ruptura. Úsalo como referencia de TP2, no como garantía.

Errores típicos
• Declarar HCH con un solo hombro visible y "esperar" que se forme el segundo.
• Entrar en la ruptura de la clavicular sin esperar cierre, solo por mecha.
• Operar el patrón contra la tendencia mayor sin contexto.

Frase de tesis
"Vendo ruptura de clavicular en HCH con cierre confirmado, stop sobre el hombro derecho, objetivo proyección de altura." Si tu tesis no cabe en una frase así, el patrón todavía no está maduro.`,
      },
      {
        id: "p6",
        title: "Cuñas ascendentes y descendentes",
        minutes: 17,
        summary: "La cuña se inclina en contra de la ruptura esperada; confírmala con volumen decreciente dentro y expansión al salir.",
        body: `Objetivo: distinguir cuña de canal y anticipar que la ruptura suele ir en contra de la pendiente de la cuña.

Qué es una cuña
Dos líneas convergentes, ambas inclinadas en la misma dirección (a diferencia del triángulo, donde una suele ser horizontal). Cuña ascendente: máximos y mínimos crecientes pero convergiendo, habitualmente bajista de salida. Cuña descendente: máximos y mínimos decrecientes convergiendo, habitualmente alcista de salida.

Por qué engaña al ojo
Dentro de una cuña ascendente el precio sube, lo que invita a pensar en continuación alcista; sin embargo, la pendiente se agota (volumen decreciente, velas cada vez más pequeñas) y la ruptura estadísticamente más común es bajista. Lo contrario en la cuña descendente.

Validación con volumen
Volumen decreciente dentro de la cuña + expansión brusca en la ruptura + cierre fuera de la línea convergente = ruptura con mayor fiabilidad. Sin ese patrón de volumen, trátala como cuña débil y exige retest.

Dónde aparece con más peso
Al final de tendencias extendidas (cuña ascendente tras un rally largo) o tras ventas agresivas (cuña descendente tras una caída prolongada). En mitad de un rango amplio, el concepto pierde fuerza.

Errores típicos
• Confundir cuña con canal paralelo (las líneas de la cuña convergen, las del canal no).
• Operar la ruptura sin esperar cierre fuera de la línea.
• Ignorar el contexto de tendencia mayor: una cuña descendente dentro de una tendencia bajista fuerte puede ser solo pausa, no reversión.

Checklist
¿Las dos líneas convergen y comparten dirección? ¿El volumen decrece dentro de la figura? ¿La ruptura trae expansión de rango y volumen en contra de la pendiente de la cuña?`,
      },
      {
        id: "p7",
        title: "Banderines, rectángulos y taza con asa",
        minutes: 18,
        summary: "Tres figuras de continuación con la misma lógica: pausa ordenada tras un impulso, no un cambio de tendencia.",
        body: `Objetivo: reconocer figuras de continuación menos citadas y tratarlas con la misma disciplina de medición y confirmación que un triángulo o bandera clásica.

Banderín (pennant)
Igual que la bandera, nace tras un movimiento fuerte (el mástil), pero en vez de un canal paralelo forma un pequeño triángulo simétrico muy comprimido en pocas velas. Ruptura esperada en la dirección del mástil, con objetivo medido por la altura del mástil proyectada desde la ruptura.

Rectángulo (consolidación en caja)
Rango horizontal claro entre dos niveles paralelos tras un movimiento direccional. A diferencia del triángulo, no converge: el precio rebota entre soporte y resistencia con mínima pendiente. La ruptura puede ir en cualquier dirección; la tendencia previa inclina la probabilidad pero no la garantiza.

Taza con asa (cup and handle)
Recuperación en forma de U (la taza) tras una caída moderada, seguida de un pequeño retroceso lateral o descendente (el asa) antes de la ruptura alcista. Típica en acciones tras resultados o en recuperaciones de mercado; exige volumen creciente en la formación de la taza y volumen de ruptura por encima de la media en el asa.

Medición común a las tres
Altura de la figura (o del mástil en el banderín) proyectada desde el punto de ruptura confirmado por cierre. Trátalo como TP2 orientativo, no como nivel garantizado.

Errores típicos
• Etiquetar cualquier rango corto como banderín sin mástil previo claro.
• Operar la ruptura de un rectángulo sin esperar retest cuando el activo es poco líquido.
• Exigir una taza perfectamente simétrica; en la práctica suelen ser asimétricas y eso no invalida la figura.

Checklist
¿Existe mástil o impulso previo claro? ¿La figura comprime rango y volumen antes de la ruptura? ¿El volumen de ruptura supera la media reciente?`,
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
      {
        id: "t4",
        title: "Medias móviles como filtro, no como señal",
        minutes: 16,
        summary: "Cruce de medias sin estructura es ruido con retraso; úsalas para filtrar, no para disparar.",
        body: `Objetivo: usar medias móviles (SMA/EMA) como contexto de tendencia y dinámico soporte/resistencia, no como sistema de entrada aislado.

Qué miden realmente
Una media es el precio medio (o ponderado) de los últimos N periodos: es un indicador retrasado por construcción. Cuanto más larga, más suave y más tarde reacciona.

Uso como filtro de tendencia
Precio por encima de la media de 50 y de 200, con la de 50 por encima de la 200: prioriza compras. Esto no genera señales, solo delimita qué operativa tiene prioridad.

Media como soporte dinámico
En tendencias sanas, el precio suele retroceder hacia una media rápida (20-21) y rebotar. El rebote necesita confirmación de vela, igual que cualquier nivel estático.

Cruce de medias (golden/death cross)
Señal clásica pero tardía: cuando la media rápida cruza la lenta, buena parte del movimiento ya ocurrió. Combínala con estructura (HH/HL) para no operar el cruce en medio de un rango.

Errores típicos
• Comprar solo porque el precio tocó la media de 20 sin vela de rechazo.
• Usar cruces de medias cortas (5/10) como sistema único en gráficos ruidosos.
• Ignorar que en rangos las medias se aplanan y cruzan constantemente sin valor predictivo.

Checklist
¿La media confirma o contradice la estructura de swings? ¿Hubo vela de rechazo en el toque, no solo el toque? ¿Usas la media como filtro de contexto y no como gatillo único?`,
      },
      {
        id: "t5",
        title: "Divergencias en osciladores: cuándo importan",
        minutes: 17,
        summary: "Una divergencia es una advertencia de momentum, no una orden de venta inmediata.",
        body: `Objetivo: distinguir divergencias relevantes de ruido y esperar confirmación de precio antes de actuar.

Qué es una divergencia
El precio hace un nuevo extremo pero el oscilador (RSI, MACD, estocástico) no lo confirma con un extremo equivalente. Señala que el momentum detrás del movimiento se debilita, aunque el precio todavía no lo refleje.

Divergencia regular vs oculta
Regular (reversión): precio hace HH pero oscilador hace LH; o precio hace LL y oscilador hace HL. Advierte posible agotamiento de tendencia.
Oculta (continuación): precio hace HL pero oscilador hace LL en tendencia alcista; sugiere que el pullback es débil y la tendencia puede continuar.

Por qué falla si se opera sola
Las divergencias pueden durar varios máximos/mínimos antes de que el precio realmente gire. Operar la primera divergencia como señal aislada suele resultar en entradas prematuras contra la tendencia.

Cómo integrarla bien
Úsala como alerta para subir el nivel de atención y buscar confirmación de estructura (CHoCH, patrón de vela, nivel) antes de actuar, no como disparador único.

Errores típicos
• Vender cada divergencia bajista en tendencia alcista fuerte.
• Ignorar en qué timeframe aparece la divergencia.
• Mezclar varios osciladores esperando que "al menos uno" confirme, sin criterio previo.

Checklist
¿La divergencia aparece en un marco relevante para tu tesis? ¿Hay además una señal de estructura que la respalde? ¿Esperaste el cierre antes de actuar, no solo la lectura del oscilador?`,
      },
      {
        id: "t6",
        title: "Confluencia precio, volumen y patrón: el filtro de triple validación",
        minutes: 20,
        summary: "Ningún patrón geométrico vale por sí solo; exige que precio, volumen y estructura cuenten la misma historia.",
        body: `Objetivo: integrar todo lo visto en acción del precio, volumen y patrones geométricos en un único checklist de validación antes de operar cualquier figura.

Por qué un patrón aislado no basta
Un triángulo, una cuña o un rectángulo describen geometría, no intención. Es el volumen el que dice si hay convicción detrás de la ruptura, y es la estructura de swings (HH/HL o LH/LL) la que dice si esa ruptura va a favor o en contra del contexto mayor.

Las tres preguntas de validación
1. Precio: ¿la ruptura cierra fuera de la figura, con rango expandido respecto a las velas previas, y en la dirección coherente con la estructura del marco superior?
2. Volumen: ¿el volumen de la vela de ruptura supera claramente la media reciente (relativo 1,2-1,5 o más)? ¿el volumen venía decreciendo dentro de la figura y no ya disperso?
3. Patrón: ¿la figura está correctamente identificada según sus reglas geométricas (convergencia, paralelismo, altura del mástil) y no es una lectura forzada para encajar la operación que ya querías hacer?

Puntuación simple
Da un punto a cada "sí". Con 3/3 el setup tiene prioridad alta; con 2/3 reduce size a la mitad; con 1/3 o menos, descarta o espera retest adicional.

Ejemplo integrado
Triángulo simétrico (patrón) + volumen decreciente dentro y pico en la ruptura (volumen) + cierre por encima de la resistencia con la estructura D1 ya alcista (precio): 3/3, candidato de alta prioridad para Playbook B.

Errores típicos
• Operar un patrón "de libro" cuando el volumen contradice la ruptura.
• Forzar la figura geométrica para justificar una entrada ya decidida de antemano.
• Ignorar que en timeframes muy bajos (M1-M5) el ruido hace que esta confluencia sea menos fiable; exige el mismo filtro con más margen.

Checklist
¿Marcaste el patrón según su definición exacta, no a ojo? ¿El volumen de ruptura confirma? ¿La estructura del marco superior no contradice la dirección? Si fallan dos de tres, espera.`,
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
      {
        id: "i4",
        title: "Perfil de volumen y punto de control (POC)",
        minutes: 18,
        summary: "El perfil de volumen muestra dónde se negoció más, no hacia dónde va el precio.",
        body: `Objetivo: leer el perfil de volumen como mapa de aceptación de precio y usar el POC como nivel de referencia, no como oráculo direccional.

Qué es el perfil de volumen
A diferencia del volumen por tiempo, el perfil de volumen agrega el volumen negociado en cada nivel de precio durante un periodo, mostrando una distribución horizontal.

Punto de control (POC)
El nivel de precio con mayor volumen negociado del periodo. Suele actuar como imán de precio y como soporte/resistencia dinámico si el precio se aleja y vuelve.

Value area
Zona que concentra habitualmente el 70% del volumen total alrededor del POC. Precio fuera de la value area en extensión fuerte suele indicar movimiento direccional con menos aceptación.

Perfil de un día vs perfil compuesto
Un perfil de una sola sesión es ruidoso; un perfil compuesto de varias semanas da niveles más fiables para swing trading. Ajusta el periodo del perfil al horizonte de tu playbook.

Errores típicos
• Tratar el POC como soporte infalible sin confirmar reacción con vela.
• Mezclar perfiles de periodos muy distintos sin criterio para la misma decisión.
• Ignorar que en activos de baja liquidez el perfil de volumen es menos representativo.

En AvizorChart
Si tu plan incluye perfil de volumen, combínalo con Auto-SR y estructura de swings: la confluencia de niveles reduce falsas señales mejor que cualquier herramienta aislada.`,
      },
      {
        id: "i5",
        title: "Acumulación, distribución y manipulación (fases simplificadas)",
        minutes: 19,
        summary: "Antes de una tendencia fuerte suele haber un rango donde el \"dinero grande\" construye posición.",
        body: `Objetivo: reconocer fases de rango con sesgo direccional oculto, sin caer en el misticismo de etiquetar cada movimiento como manipulación institucional.

Acumulación
Rango lateral tras una caída prolongada, con barridos repetidos de mínimos seguidos de recuperaciones cada vez más rápidas. Señal de posible acumulación: rangos decrecientes con mechas inferiores repetidas y cierre fuerte.

Distribución
Rango lateral tras una subida prolongada, con barridos repetidos de máximos sin continuación, y cierre débil. Es el espejo de la acumulación.

Fase de manipulación (spring / upthrust)
Un barrido final más allá del rango que atrapa a los últimos operadores en el lado equivocado, justo antes del movimiento direccional real.

Cómo operarlo con disciplina
No anticipes la fase; confírmala con estructura (CHoCH tras el barrido) y volumen. El rango puede durar semanas: la paciencia es parte del método.

Errores típicos
• Etiquetar cualquier rango como acumulación institucional sin barrido ni estructura de confirmación.
• Entrar en el spring sin esperar el CHoCH posterior.
• Usar este concepto para justificar pérdidas repetidas en vez de revisar el plan.

Checklist
¿Hay rango previo claro con barridos repetidos? ¿El barrido final fue más agresivo que los anteriores? ¿Confirmaste con cierre y estructura antes de operar la salida del rango?`,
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
      {
        id: "r4",
        title: "Drawdown y curva de capital: cuándo parar",
        minutes: 16,
        summary: "Recuperar un drawdown grande exige un rendimiento desproporcionado; prevenir pesa más que curar.",
        body: `Objetivo: entender la matemática del drawdown y fijar reglas de parada antes de necesitarlas.

La matemática que casi nadie hace
Perder 20% exige ganar 25% para volver al origen. Perder 50% exige ganar 100%. Cuanto mayor el drawdown, desproporcionadamente mayor el esfuerzo para recuperarlo.

Drawdown máximo tolerable
Defínelo antes de operar, no durante la racha mala: por ejemplo, -8% de cuenta en el mes implica parar, revisar diario y journaling, y volver con size reducido hasta reconstruir confianza y evidencia.

Curva de capital como diagnóstico
Una curva ascendente con mesetas cortas es saludable. Una curva con drawdowns cada vez más profundos y recuperaciones cada vez más lentas es señal de que el sistema se está deteriorando, no de mala suerte.

Reglas de circuit breaker
• Pérdida diaria máxima: detener el día.
• Pérdida semanal máxima: pausa de revisión obligatoria.
• Drawdown mensual máximo: reducir size a la mitad hasta confirmar reversión de la curva.

Errores típicos
• Aumentar size tras el drawdown para "recuperar rápido".
• Ignorar reglas de parada propias porque "esta vez es diferente".
• Medir solo PnL absoluto sin relacionarlo con el riesgo asumido para llegar ahí.

Checklist
¿Tienes un límite de drawdown diario, semanal y mensual escrito? ¿Respetaste el último límite alcanzado? ¿La curva de capital mejora o empeora en las últimas cuatro semanas?`,
      },
      {
        id: "r5",
        title: "Apalancamiento y margen: la trampa de los contratos grandes",
        minutes: 15,
        summary: "El apalancamiento no aumenta tu edge; solo amplifica el resultado, bueno o malo, del mismo plan.",
        body: `Objetivo: separar el concepto de apalancamiento disponible del tamaño de posición realmente prudente.

Qué es el apalancamiento
Capacidad de controlar una posición mayor que el capital depositado. Un apalancamiento de 1:30 no significa que debas usar 30 veces tu capital; es solo el límite técnico del bróker.

La trampa común
Disponer de apalancamiento alto invita a calcular el size por "cuánto puedo abrir" en vez de "cuánto puedo permitirme perder". El size correcto nace de la distancia al stop y el % de riesgo, nunca del margen disponible.

Llamada de margen
Cuando las pérdidas flotantes consumen el margen libre, el bróker puede cerrar posiciones automáticamente, a menudo en el peor momento. Mantener margen libre amplio es parte de la gestión de riesgo.

Apalancamiento efectivo vs nominal
Lo relevante no es el apalancamiento que ofrece el bróker, sino el que realmente usas: (tamaño de posición x precio) / capital propio.

Errores típicos
• Usar el máximo apalancamiento disponible "porque está ahí".
• No comprobar el margen requerido antes de abrir varias posiciones correlacionadas a la vez.
• Confundir "puedo abrir este size" con "debo abrir este size".

Checklist
¿Calculaste el size por riesgo y distancia al stop, no por margen disponible? ¿Queda margen libre suficiente tras abrir la posición? ¿Sabes cuál es tu apalancamiento efectivo real, no solo el nominal del bróker?`,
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
      {
        id: "y4",
        title: "Overtrading y el aburrimiento como enemigo",
        minutes: 15,
        summary: "Operar para sentir algo es la forma más cara de entretenimiento que existe.",
        body: `Objetivo: reconocer el overtrading como síntoma emocional y ponerle límites estructurales, no solo fuerza de voluntad.

Qué es overtrading
Abrir más operaciones de las que tu plan justifica: por aburrimiento, por necesidad de acción, o por intentar compensar un día plano. No se define por el número absoluto de trades, sino por la falta de setup real detrás de cada uno.

El mercado no te debe actividad
Hay sesiones sin setups válidos según tu playbook. Aceptar cero trades como resultado correcto de un día de análisis es tan profesional como cerrar una operación ganadora.

Señales de alarma
• Abrir una posición pocos minutos después de cerrar la anterior sin nuevo análisis.
• Operar un activo fuera de tu watchlist habitual porque algo se mueve.
• Sentir alivio al entrar en una operación, más que convicción en la tesis.

Límite estructural
Fija un número máximo de operaciones por sesión antes de empezar. Alcanzado el límite, cierra la plataforma, aunque veas otra oportunidad.

Errores típicos
• Justificar cada entrada adicional como "otro setup válido" en caliente.
• Confundir estar ocupado con estar generando edge.
• Aumentar frecuencia en los días de peor rendimiento, justo cuando más disciplina hace falta.

Checklist
¿Esta operación está dentro de tu límite diario de trades? ¿Puedes nombrar el setup exacto de tu playbook que la justifica? ¿La abres por tesis o por aburrimiento?`,
      },
      {
        id: "y5",
        title: "Construir confianza basada en proceso, no en resultado",
        minutes: 16,
        summary: "Un buen trade con mal resultado sigue siendo un buen trade; un mal trade con buen resultado no lo es.",
        body: `Objetivo: separar la evaluación de una operación de su resultado económico puntual.

Por qué el resultado engaña
Un sistema con 45% de aciertos y buena relación R:R puede perder cinco veces seguidas y seguir siendo rentable a largo plazo. Evaluar cada trade solo por si ganó o perdió ignora la naturaleza probabilística del trading.

Evaluación por proceso
Pregúntate, trade a trade: ¿seguiste tu playbook? ¿el size fue el correcto según tu riesgo definido? ¿el SL estaba en el lugar estructuralmente correcto? Si las tres respuestas son sí, fue una buena operación, gane o pierda.

Confianza frágil vs confianza robusta
La confianza frágil depende de la última racha de resultados y se derrumba con tres pérdidas seguidas. La confianza robusta se apoya en la evidencia acumulada de que el proceso, ejecutado con disciplina, tiene expectativa positiva a largo plazo.

Cómo construirla
Revisa tu diario periódicamente enfocándote en adherencia al plan, no solo en el PnL. Celebra explícitamente los trades perdedores bien ejecutados tanto como los ganadores.

Errores típicos
• Sentirte "mejor trader" solo después de una racha ganadora reciente.
• Abandonar un sistema con expectativa probada tras una muestra pequeña de pérdidas.
• Medir tu valía como operador por el PnL del día, en vez de por la calidad de las decisiones.

Frase clave
"Juzgo mis operaciones por el proceso en el momento de abrirlas, no por el resultado que ya no puedo controlar."`,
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
      {
        id: "m4",
        title: "Playbook D — Operativa de rango (mean reversion)",
        minutes: 18,
        summary: "Comprar en el extremo barato del rango y vender en el caro, mientras no haya ruptura confirmada.",
        body: `Contexto
Mercado sin tendencia clara en el marco de contexto (D1/H4): máximos y mínimos horizontales, ATR plano o decreciente, sin eventos de calendario de alto impacto inminentes.

Condiciones
1. Rango definido con al menos dos toques confirmados en cada extremo.
2. Rechazo claro (vela de rechazo o CHoCH menor en LTF) en el extremo operado.
3. Oscilador (RSI/estocástico) en zona extrema coherente con el extremo de precio, como confluencia.

Entrada / SL / TP
• Entrada en el extremo del rango tras confirmación de rechazo.
• SL justo más allá del extremo operado, fuera del ruido habitual de mechas en ese nivel.
• TP1: zona media del rango (equilibrio); TP2: extremo opuesto si el rango es amplio y sin señales de ruptura.

Invalidación
Cierre sostenido más allá del extremo operado con volumen: el rango puede estar rompiendo, no es momento de seguir operando mean reversion en esa dirección.

Errores típicos
• Mantener la operativa de rango cuando ya hay señales de ruptura.
• Operar el centro del rango esperando reversión sin estar en el extremo.
• Ignorar calendario económico que puede romper el rango de forma repentina.

Práctica Replay Lab
Declara "Playbook D" antes de BUY/SELL; el evaluador comprueba que el precio estaba realmente en un extremo de rango reconocible, no en zona intermedia.`,
      },
      {
        id: "m5",
        title: "Playbook E — Seguimiento de tendencia con pirámide (scaling in)",
        minutes: 19,
        summary: "Añadir a favor de la tendencia solo tras confirmación, nunca para promediar una pérdida.",
        body: `Contexto
Tendencia clara y sostenida en el marco de contexto (secuencia de HH/HL o LH/LL), con playbook A (pullback) ya validado como entrada inicial.

Condiciones para añadir
1. La posición inicial ya está en beneficio y el SL se ha movido a breakeven o mejor.
2. Se forma un nuevo pullback con estructura sana (nuevo HL en tendencia alcista) en el marco de ejecución.
3. El tamaño total de la posición tras el añadido respeta el riesgo máximo por idea definido para la cuenta.

Entrada / SL / TP
• Añadido en el nuevo HL con confirmación de rechazo, igual que una entrada independiente.
• SL del añadido en el nuevo swing que invalida; el SL de la posición original permanece o sube a breakeven.
• TP: gestiona cada tramo por separado; el tramo inicial puede cerrarse antes para asegurar ganancia mientras el añadido corre más.

Por qué no es lo mismo que promediar a la baja
Promediar una posición perdedora añade riesgo a una tesis que ya está fallando. Piramidar añade riesgo a una tesis que el mercado ya confirmó con movimiento a favor; son conceptos opuestos aunque ambos añadan tamaño.

Errores típicos
• Añadir posición cuando el precio va en contra, llamándolo "piramidar".
• Añadir tamaño excesivo que supera el riesgo máximo por idea solo porque "va ganando".
• No mover el SL de los tramos anteriores a breakeven antes de añadir el siguiente.

Gestión
Define de antemano cuántos tramos máximo permite tu playbook (habitualmente 2-3) y el riesgo total acumulado permitido. Sin este límite escrito, la pirámide se convierte fácilmente en sobreexposición.`,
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
