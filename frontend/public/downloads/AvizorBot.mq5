//+------------------------------------------------------------------+
//|                                                   AvizorBot.mq5   |
//|                              AvizorChart.dev · Experto autónomo   |
//|                                                                   |
//|  QUÉ ES ESTO                                                      |
//|  ───────────                                                      |
//|  Un solo experto que hace las dos cosas que antes estaban          |
//|  repartidas entre dos archivos (AvizorBot + AvizorBridge):         |
//|                                                                   |
//|    1. OPERA SOLO, con reglas mecánicas y medibles. Todo lo que     |
//|       decide la entrada, el stop y la salida está aquí dentro, en  |
//|       parámetros. Por eso se puede pasar por el Probador de        |
//|       Estrategias con los datos reales de TU bróker y ver qué      |
//|       habría hecho de verdad, vela a vela.                         |
//|                                                                   |
//|    2. PROTEGE LA CUENTA, pase lo que pase. Los límites de pérdida  |
//|       diaria y total, el stop obligatorio, el tiempo mínimo en     |
//|       mercado y el número máximo de operaciones viven en el        |
//|       terminal. Funcionan aunque se caiga internet, aunque el      |
//|       servidor esté apagado y aunque la IA diga una barbaridad.    |
//|                                                                   |
//|  Y, si se activa, habla con la web para que la Mesa IA le dé el    |
//|  visto bueno antes de abrir y para avisar por Telegram/correo.     |
//|                                                                   |
//|  JERARQUÍA (importante)                                            |
//|  ──────────────────────                                            |
//|  El código decide QUÉ SE PUEDE hacer. La IA decide SI SE HACE.     |
//|  Si discrepan, gana el código. La IA puede vetar una entrada o      |
//|  pedir que se proteja/cierre una posición, pero NO puede:          |
//|      · abrir nada que las reglas de riesgo no permitan             |
//|      · quitar un stop ni alejarlo                                  |
//|      · saltarse el límite diario de la firma de fondeo             |
//|  Si la IA no contesta, el experto sigue protegiendo lo abierto      |
//|  pero no abre nada nuevo (ver IA_ObligatoriaParaAbrir).            |
//|                                                                   |
//|  AVISO HONESTO SOBRE LA RENTABILIDAD                               |
//|  ───────────────────────────────────                               |
//|  Ninguna de las configuraciones probadas sobre 10 años de datos    |
//|  (12 pares + oro, H1/H4/diario) dio beneficio fuera de la muestra  |
//|  de ajuste. Este experto NO viene con una estrategia ganadora      |
//|  garantizada: viene con un banco de pruebas honesto y un chaleco   |
//|  salvavidas. Usa el Probador con los datos de tu bróker antes de   |
//|  poner un euro, y después demo. Nunca al revés.                    |
//+------------------------------------------------------------------+
#property copyright "AvizorChart.dev"
#property link      "https://avizorchart.dev"
#property version   "2.00"
#property strict
#property description "Experto autónomo con protecciones duras locales y puente opcional a la Mesa IA de AvizorChart."

#include <Trade\Trade.mqh>
#include <Trade\PositionInfo.mqh>
#include <Trade\SymbolInfo.mqh>

//+------------------------------------------------------------------+
//|  Tipos                                                            |
//+------------------------------------------------------------------+
enum ENUM_ESTRATEGIA
  {
   EST_SUPERTREND_GIRO,      // Supertrend: entrar cuando gira
   EST_SUPERTREND_PULLBACK,  // Supertrend + retroceso a la EMA
   EST_COMPRESION,           // Compresión/triángulo: rotura del rango estrecho
   EST_CRUCE_EMA,            // Cruce del precio con la EMA (ej. EMA 19)
   EST_CANAL_DONCHIAN        // Rotura de canal (Donchian)
  };

enum ENUM_SALIDA
  {
   SAL_TP_FIJO,              // Objetivo fijo en múltiplos del riesgo (R)
   SAL_SENAL_CONTRARIA,      // Salir cuando la estrategia gire
   SAL_SOLO_TRAILING         // Sin objetivo: dejar correr con trailing
  };

enum ENUM_SESION
  {
   SES_TODAS,                // Todas las horas
   SES_LONDRES_NY,           // Solo Londres + Nueva York
   SES_SOLO_NY               // Solo Nueva York
  };

//+------------------------------------------------------------------+
//|  Parámetros — ESTRATEGIA (esto es lo que se prueba en el Probador) |
//+------------------------------------------------------------------+
input group "═══ Estrategia ═══"
input ENUM_ESTRATEGIA  Estrategia              = EST_COMPRESION;   // Qué busca para entrar
input ENUM_TIMEFRAMES  TF_Operativa            = PERIOD_CURRENT;   // Temporalidad de trabajo
input bool             SoloAlCerrarVela        = true;             // Decidir solo con velas cerradas

input group "─── Supertrend ───"
input int              ST_Periodo              = 10;               // Periodo ATR del Supertrend
input double           ST_Multiplicador        = 1.4;              // Multiplicador del Supertrend

input group "─── Medias ───"
input int              EMA_Rapida              = 19;              // EMA de entrada (cruce / pullback)
input bool             Filtro_Tendencia        = true;            // Operar solo a favor de la EMA lenta
input int              EMA_Lenta               = 200;             // EMA de tendencia

input group "─── Compresión / canal ───"
input int              Compresion_Velas        = 12;              // Velas del rango a vigilar
input double           Compresion_MaxATR       = 3.0;             // Rango máximo del canal, en ATR
input int              Donchian_Entrada        = 55;              // Velas del canal de entrada
input int              Donchian_Salida         = 20;              // Velas del canal de salida

input group "─── Filtros de confirmación ───"
input bool             Filtro_Volumen          = true;            // Exigir volumen por encima de su media
input double           Volumen_Minimo_Ratio    = 1.3;             // Volumen mínimo (1.3 = 30% sobre la media)
input int              Volumen_Media_Velas     = 20;              // Velas para la media de volumen
input bool             Filtro_Supertrend       = false;           // Exigir que el Supertrend acompañe
input bool             Filtro_TF_Superior      = false;           // Exigir que la temporalidad mayor acompañe
input ENUM_TIMEFRAMES  TF_Superior             = PERIOD_D1;       // Temporalidad mayor de referencia
input double           ATR_Minimo_Puntos       = 0;               // ATR mínimo para operar (0 = sin filtro)

//+------------------------------------------------------------------+
//|  Parámetros — SALIDAS                                             |
//+------------------------------------------------------------------+
input group "═══ Salidas ═══"
input ENUM_SALIDA      TipoSalida              = SAL_TP_FIJO;     // Cómo se sale
input double           SL_ATR                  = 1.5;             // Stop-loss en múltiplos de ATR
input double           TP_R                    = 2.0;             // Objetivo en múltiplos del riesgo (R)
input bool             Usar_Breakeven          = true;            // Mover el stop a la entrada
input double           Breakeven_En_R          = 1.0;             // ...al llegar a estos R de beneficio
input double           Breakeven_Colchon_R     = 0.1;             // Margen por encima de la entrada, en R
input bool             Usar_Trailing           = true;            // Trailing stop
input double           Trailing_ATR            = 2.0;             // Distancia del trailing, en ATR
input double           Trailing_Desde_R        = 1.0;             // Empezar a arrastrar a partir de estos R
input int              Cerrar_Tras_Velas       = 0;               // Cerrar si sigue abierta tras N velas (0 = no)

//+------------------------------------------------------------------+
//|  Parámetros — RIESGO Y REGLAS DE LA FIRMA (protecciones duras)    |
//+------------------------------------------------------------------+
input group "═══ Riesgo por operación ═══"
input double           Riesgo_Pct              = 0.5;             // % del balance a arriesgar por operación
input double           Lote_Fijo               = 0;               // Lote fijo (0 = calcular por riesgo)
input double           Lote_Maximo             = 5.0;             // Tope absoluto de lotes
input int              Max_Posiciones          = 1;               // Posiciones simultáneas de este experto
input int              Max_Operaciones_Dia     = 5;               // Máximo de entradas por día
input int              Min_Minutos_Entre_Ops   = 15;              // Espera mínima entre entradas

input group "═══ Reglas de la firma de fondeo ═══"
input bool             Aplicar_Reglas_Firma    = true;            // Activar los límites de la firma
input double           Max_Perdida_Diaria_Pct  = 3.0;             // Pérdida diaria máxima (%)
input double           Max_Perdida_Total_Pct   = 6.0;             // Pérdida total máxima (%)
input bool             Drawdown_Trailing       = true;            // El límite total sigue al máximo alcanzado
input double           Objetivo_Beneficio_Pct  = 0;               // Parar al alcanzar este beneficio (0 = no)
input double           Margen_Seguridad_Pct    = 20.0;            // Parar al consumir este % del límite diario
input int              Hora_Reset_Diario_UTC   = 0;               // Hora UTC del corte diario de la firma
input int              Min_Segundos_En_Mercado = 150;             // Tiempo mínimo por operación (anti-scalping)

input group "═══ Filtros de mercado ═══"
input ENUM_SESION      Sesion                  = SES_LONDRES_NY;  // Horario permitido
input int              Desfase_Servidor_UTC    = 0;               // Horas de diferencia del bróker frente a UTC
input bool             Evitar_Viernes_Tarde    = true;            // No abrir el viernes por la tarde
input int              Viernes_Cierre_Hora_UTC = 19;              // Hora UTC a partir de la cual no se abre
input double           Spread_Maximo_Puntos    = 30;              // Spread máximo admitido (0 = sin filtro)
input bool             Filtro_Noticias         = true;            // No abrir alrededor de noticias
input int              Noticias_Minutos_Antes  = 30;              // Minutos de bloqueo antes
input int              Noticias_Minutos_Despues= 30;              // Minutos de bloqueo después

//+------------------------------------------------------------------+
//|  Parámetros — PUENTE CON LA WEB (se apaga solo en el Probador)     |
//+------------------------------------------------------------------+
input group "═══ Puente con AvizorChart ═══"
input bool             Usar_Puente_Web         = false;           // Conectar con la web (IA + avisos)
input string           URL_Backend             = "https://avizorchart.dev"; // URL del servidor
input string           Clave_EA                = "";              // Clave del EA (MT5_EA_KEY del servidor)
input bool             IA_ObligatoriaParaAbrir = true;            // Sin visto bueno de la IA, no se abre
input int              IA_Timeout_Segundos     = 8;               // Espera máxima a la IA
input bool             Aceptar_Ordenes_Web     = true;            // Ejecutar órdenes que mande la web
input bool             Aceptar_Cierres_Web     = true;            // Aceptar cierres y ajustes de stop de la web
input bool             Sincronizar_Reglas_Web  = true;            // Leer las reglas configuradas en la web
input int              Caducidad_Orden_Horas   = 12;              // Horas que aguanta una orden en espera
input int              Heartbeat_Segundos      = 10;              // Cada cuánto informa del estado

input group "═══ General ═══"
input long             Magic                   = 20250101;        // Identificador de las operaciones del experto
input int              Deslizamiento_Puntos    = 20;              // Deslizamiento admitido
input bool             Mostrar_Panel           = true;            // Panel en el gráfico
input bool             Log_Detallado           = true;            // Escribir el porqué de cada decisión

//+------------------------------------------------------------------+
//|  Estado                                                           |
//+------------------------------------------------------------------+
CTrade          trade;
CPositionInfo   posinfo;
CSymbolInfo     siminfo;

int      h_atr = INVALID_HANDLE;
int      h_atr_st = INVALID_HANDLE;
int      h_ema_rapida = INVALID_HANDLE;
int      h_ema_lenta = INVALID_HANDLE;
int      h_atr_sup = INVALID_HANDLE;

datetime ultima_vela        = 0;
datetime ultima_entrada     = 0;
datetime inicio_dia         = 0;
double   balance_inicio_dia = 0;
double   equity_maximo      = 0;
double   balance_inicial    = 0;
int      ops_hoy            = 0;
bool     parado_por_regla   = false;
string   motivo_parada      = "";
datetime ultimo_heartbeat   = 0;
datetime ultimo_sondeo_web  = 0;
datetime ultima_sync_reglas = 0;

// ── Reglas EFECTIVAS ─────────────────────────────────────────────────────────
// Son las que de verdad se aplican: lo más estricto entre los parámetros de
// este experto y lo que el usuario haya configurado en la web. Arrancan con los
// parámetros locales, así que si la web nunca contesta, el experto queda
// protegido exactamente igual que si trabajara solo.
double   ef_riesgo_pct        = 0;
double   ef_perdida_diaria    = 0;
double   ef_perdida_total     = 0;
int      ef_max_posiciones    = 1;
int      ef_max_ops_dia       = 5;
int      ef_min_segundos      = 150;
int      ef_noticias_antes    = 30;
int      ef_noticias_despues  = 30;
bool     reglas_de_la_web     = false;
string   ultimo_mensaje_ia  = "";
int      digitos            = 5;
double   punto              = 0.00001;

// Noticias cargadas del calendario del terminal
datetime noticias[];
int      n_noticias = 0;
datetime noticias_cargadas = 0;

//+------------------------------------------------------------------+
//|  Utilidades                                                       |
//+------------------------------------------------------------------+
void Log(string texto)
  {
   if(Log_Detallado)
      Print("[AvizorBot] ", texto);
  }

bool EnProbador()
  {
   return (bool)MQLInfoInteger(MQL_TESTER) || (bool)MQLInfoInteger(MQL_OPTIMIZATION);
  }

// El puente nunca se usa en el Probador: WebRequest no funciona ahí y, aunque
// funcionara, mezclar respuestas de una IA no determinista con un backtest haría
// que el resultado no se pudiera repetir ni creer.
bool PuenteActivo()
  {
   return Usar_Puente_Web && !EnProbador();
  }

datetime AhoraUTC()
  {
   return TimeGMT();
  }

datetime HoraServidorAUTC(datetime t)
  {
   return t - (datetime)(Desfase_Servidor_UTC * 3600);
  }

double NormalizarPrecio(double precio)
  {
   return NormalizeDouble(precio, digitos);
  }

//+------------------------------------------------------------------+
//|  Inicio                                                           |
//+------------------------------------------------------------------+
int OnInit()
  {
   if(!siminfo.Name(_Symbol))
     {
      Print("[AvizorBot] No se pudo leer el símbolo ", _Symbol);
      return INIT_FAILED;
     }
   digitos = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
   punto   = SymbolInfoDouble(_Symbol, SYMBOL_POINT);

   ENUM_TIMEFRAMES tf = (TF_Operativa == PERIOD_CURRENT) ? _Period : TF_Operativa;

   h_atr        = iATR(_Symbol, tf, 14);
   h_atr_st     = iATR(_Symbol, tf, ST_Periodo);
   h_ema_rapida = iMA(_Symbol, tf, EMA_Rapida, 0, MODE_EMA, PRICE_CLOSE);
   h_ema_lenta  = iMA(_Symbol, tf, EMA_Lenta, 0, MODE_EMA, PRICE_CLOSE);
   h_atr_sup    = iATR(_Symbol, TF_Superior, ST_Periodo);

   if(h_atr == INVALID_HANDLE || h_atr_st == INVALID_HANDLE ||
      h_ema_rapida == INVALID_HANDLE || h_ema_lenta == INVALID_HANDLE)
     {
      Print("[AvizorBot] No se pudieron crear los indicadores.");
      return INIT_FAILED;
     }

   trade.SetExpertMagicNumber((ulong)Magic);
   trade.SetDeviationInPoints((ulong)Deslizamiento_Puntos);
   trade.SetTypeFillingBySymbol(_Symbol);
   trade.LogLevel(LOG_LEVEL_ERRORS);

   balance_inicial    = AccountInfoDouble(ACCOUNT_BALANCE);
   equity_maximo      = MathMax(balance_inicial, AccountInfoDouble(ACCOUNT_EQUITY));

   // Las reglas efectivas parten SIEMPRE de los parámetros locales.
   ReglasPorDefecto();
   ReiniciarDiaSiToca();

   if(ef_riesgo_pct <= 0 && Lote_Fijo <= 0)
     {
      Print("[AvizorBot] Hay que poner Riesgo_Pct o Lote_Fijo. Sin tamaño no se opera.");
      return INIT_FAILED;
     }

   Log(StringFormat("Iniciado en %s %s · estrategia=%d · riesgo=%.2f%% · puente=%s",
                    _Symbol, EnumToString(tf), (int)Estrategia, Riesgo_Pct,
                    PuenteActivo() ? "SÍ" : "no"));

   if(Usar_Puente_Web && EnProbador())
      Log("Probador detectado: el puente web y la IA quedan desconectados (resultado puramente mecánico).");

   if(Mostrar_Panel && !EnProbador())
      EventSetTimer(1);

   return INIT_SUCCEEDED;
  }

void OnDeinit(const int reason)
  {
   EventKillTimer();
   ObjectsDeleteAll(0, "avz_");
   if(h_atr != INVALID_HANDLE) IndicatorRelease(h_atr);
   if(h_atr_st != INVALID_HANDLE) IndicatorRelease(h_atr_st);
   if(h_ema_rapida != INVALID_HANDLE) IndicatorRelease(h_ema_rapida);
   if(h_ema_lenta != INVALID_HANDLE) IndicatorRelease(h_ema_lenta);
   if(h_atr_sup != INVALID_HANDLE) IndicatorRelease(h_atr_sup);
  }

//+------------------------------------------------------------------+
//|  Reglas efectivas: parámetros locales vs. configuración de la web  |
//|                                                                   |
//|  La web solo puede APRETAR. Si dice "riesgo 2%" y aquí pone 0,5%,  |
//|  manda el 0,5%. Si dice "0,25%", manda el 0,25%. Así se puede      |
//|  ajustar desde el móvil sin poder aflojar por error (ni a propósito)|
//|  una protección que es lo único que separa la cuenta del desastre. |
//+------------------------------------------------------------------+
void ReglasPorDefecto()
  {
   ef_riesgo_pct       = Riesgo_Pct;
   ef_perdida_diaria   = Max_Perdida_Diaria_Pct;
   ef_perdida_total    = Max_Perdida_Total_Pct;
   ef_max_posiciones   = Max_Posiciones;
   ef_max_ops_dia      = Max_Operaciones_Dia;
   ef_min_segundos     = Min_Segundos_En_Mercado;
   ef_noticias_antes   = Noticias_Minutos_Antes;
   ef_noticias_despues = Noticias_Minutos_Despues;
   reglas_de_la_web    = false;
  }

void SincronizarReglas()
  {
   if(!PuenteActivo() || !Sincronizar_Reglas_Web)
      return;
   if(ultima_sync_reglas > 0 && TimeCurrent() - ultima_sync_reglas < 300)
      return;   // cada 5 minutos basta
   ultima_sync_reglas = TimeCurrent();

   string json = "";
   if(!LlamarBackend("/api/mt5/config-ea", "GET", "", json))
      return;              // la web no contesta: se sigue con lo local
   if(StringFind(json, "\"ok\":true") < 0 && StringFind(json, "\"ok\": true") < 0)
      return;

   ReglasPorDefecto();     // se parte siempre de lo local y se aprieta desde ahí

   double v;
   v = StringToDouble(LeerCampo(json, "riesgo_pct"));
   if(v > 0) ef_riesgo_pct = MathMin(ef_riesgo_pct, v);

   v = StringToDouble(LeerCampo(json, "max_perdida_diaria_pct"));
   if(v > 0) ef_perdida_diaria = MathMin(ef_perdida_diaria, v);

   v = StringToDouble(LeerCampo(json, "max_drawdown_total_pct"));
   if(v > 0) ef_perdida_total = MathMin(ef_perdida_total, v);

   v = StringToDouble(LeerCampo(json, "max_posiciones"));
   if(v >= 1) ef_max_posiciones = (int)MathMin((double)ef_max_posiciones, v);

   v = StringToDouble(LeerCampo(json, "max_operaciones_dia"));
   if(v >= 1) ef_max_ops_dia = (int)MathMin((double)ef_max_ops_dia, v);

   // En estos dos, "más estricto" es MÁS grande: más tiempo mínimo en mercado y
   // una ventana de noticias más ancha protegen más.
   v = StringToDouble(LeerCampo(json, "min_segundos_en_mercado"));
   if(v > 0) ef_min_segundos = (int)MathMax((double)ef_min_segundos, v);

   v = StringToDouble(LeerCampo(json, "ventana_noticias_min"));
   if(v > 0)
     {
      ef_noticias_antes   = (int)MathMax((double)ef_noticias_antes, v);
      ef_noticias_despues = (int)MathMax((double)ef_noticias_despues, v);
     }

   reglas_de_la_web = true;
   Log(StringFormat("Reglas sincronizadas con la web · riesgo %.2f%% · diaria %.2f%% · total %.2f%% · "
                    "máx %d posición(es) · %d op/día · %d s mínimo",
                    ef_riesgo_pct, ef_perdida_diaria, ef_perdida_total,
                    ef_max_posiciones, ef_max_ops_dia, ef_min_segundos));
  }

//+------------------------------------------------------------------+
//|  Corte diario de la firma                                         |
//+------------------------------------------------------------------+
void ReiniciarDiaSiToca()
  {
   datetime ahora = AhoraUTC();
   MqlDateTime d;
   TimeToStruct(ahora, d);

   // El día de la firma empieza a Hora_Reset_Diario_UTC, no a medianoche local.
   datetime corte = (datetime)(ahora - (d.hour * 3600 + d.min * 60 + d.sec))
                    + (datetime)(Hora_Reset_Diario_UTC * 3600);
   if(corte > ahora)
      corte -= 86400;

   if(corte != inicio_dia)
     {
      inicio_dia = corte;
      // La firma mide la pérdida diaria desde el MAYOR entre balance y equity al
      // corte: si cerraste el día con beneficio flotante, ese es tu punto de
      // partida, no el balance.
      balance_inicio_dia = MathMax(AccountInfoDouble(ACCOUNT_BALANCE),
                                   AccountInfoDouble(ACCOUNT_EQUITY));
      ops_hoy = 0;
      if(!parado_por_regla || StringFind(motivo_parada, "diaria") >= 0)
        {
         parado_por_regla = false;
         motivo_parada = "";
        }
      Log(StringFormat("Nuevo día de la firma · referencia %.2f", balance_inicio_dia));
     }
  }

//+------------------------------------------------------------------+
//|  Protecciones duras: ¿puede este experto seguir operando?         |
//|                                                                   |
//|  Esto es lo que de verdad aprueba o suspende un fondeo. No se      |
//|  salta ni por orden de la IA ni por orden de la web.               |
//+------------------------------------------------------------------+
bool CuentaBloqueada()
  {
   if(!Aplicar_Reglas_Firma)
      return false;

   double equity  = AccountInfoDouble(ACCOUNT_EQUITY);
   equity_maximo  = MathMax(equity_maximo, equity);

   // ── Pérdida diaria ──────────────────────────────────────────────────
   if(ef_perdida_diaria > 0 && balance_inicio_dia > 0)
     {
      double limite_diario = balance_inicio_dia * ef_perdida_diaria / 100.0;
      // No se apura hasta el límite: se para antes, con un margen. Llegar justo
      // al límite y que un deslizamiento lo cruce es perder la cuenta por nada.
      double usable = limite_diario * (1.0 - Margen_Seguridad_Pct / 100.0);
      double perdida_hoy = balance_inicio_dia - equity;
      if(perdida_hoy >= usable)
        {
         CerrarTodoYParar(StringFormat("límite de pérdida diaria (%.2f de %.2f permitidos)",
                                       perdida_hoy, limite_diario));
         return true;
        }
     }

   // ── Pérdida total ───────────────────────────────────────────────────
   if(ef_perdida_total > 0)
     {
      double referencia = Drawdown_Trailing ? equity_maximo : balance_inicial;
      double limite = referencia * ef_perdida_total / 100.0;
      double usable = limite * (1.0 - Margen_Seguridad_Pct / 100.0);
      if(referencia - equity >= usable)
        {
         CerrarTodoYParar(StringFormat("límite de pérdida total (%.2f de %.2f permitidos)",
                                       referencia - equity, limite));
         return true;
        }
     }

   // ── Objetivo alcanzado: también es motivo para parar ─────────────────
   if(Objetivo_Beneficio_Pct > 0 && balance_inicial > 0)
     {
      if(equity >= balance_inicial * (1.0 + Objetivo_Beneficio_Pct / 100.0))
        {
         CerrarTodoYParar(StringFormat("objetivo de beneficio alcanzado (+%.1f%%)",
                                       Objetivo_Beneficio_Pct));
         return true;
        }
     }

   return parado_por_regla;
  }

void CerrarTodoYParar(string motivo)
  {
   if(parado_por_regla)
      return;
   parado_por_regla = true;
   motivo_parada = motivo;
   Print("[AvizorBot] PARADA: ", motivo, ". Se cierra todo y no se abre nada más.");
   CerrarTodasLasPosiciones("parada por regla: " + motivo);
   if(PuenteActivo())
      AvisarWeb("PARADA", motivo);
  }

void CerrarTodasLasPosiciones(string motivo)
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      if(!posinfo.SelectByIndex(i))
         continue;
      if(posinfo.Symbol() != _Symbol || posinfo.Magic() != Magic)
         continue;
      // Ni siquiera para cerrar se salta el tiempo mínimo en mercado, salvo que
      // sea una parada por regla de la firma (ahí manda proteger la cuenta).
      trade.PositionClose(posinfo.Ticket());
      Log("Cerrada " + (string)posinfo.Ticket() + " · " + motivo);
     }
  }

//+------------------------------------------------------------------+
//|  Indicadores                                                      |
//+------------------------------------------------------------------+
double LeerBuffer(int handle, int shift)
  {
   double b[];
   if(CopyBuffer(handle, 0, shift, 1, b) != 1)
      return 0;
   return b[0];
  }

// ── Memoria del Supertrend ───────────────────────────────────────────────────
// Calcularlo cuesta recorrer 300 velas, y se consulta varias veces por tick
// (señal, filtro, gestión). Sin memoria, una prueba de tres años en el Probador
// con ticks reales tarda horas. Como el valor solo cambia cuando cambia la
// vela, se guarda por (temporalidad, desplazamiento, hora de la vela).
#define ST_MEMORIA 8
datetime st_memo_vela[ST_MEMORIA];
int      st_memo_shift[ST_MEMORIA];
int      st_memo_tf[ST_MEMORIA];
int      st_memo_valor[ST_MEMORIA];
bool     st_memo_usada[ST_MEMORIA];
int      st_memo_siguiente = 0;

int SupertrendDireccion(int shift, ENUM_TIMEFRAMES tf, int handle_atr, double mult)
  {
   ENUM_TIMEFRAMES tf_real = (tf == PERIOD_CURRENT) ? _Period : tf;
   datetime vela = iTime(_Symbol, tf_real, shift);

   for(int i = 0; i < ST_MEMORIA; i++)
      if(st_memo_usada[i] && st_memo_vela[i] == vela &&
         st_memo_shift[i] == shift && st_memo_tf[i] == (int)tf_real)
         return st_memo_valor[i];

   int dir = SupertrendCalcular(shift, tf_real, handle_atr, mult);

   int r = st_memo_siguiente % ST_MEMORIA;
   st_memo_siguiente++;
   st_memo_vela[r]  = vela;
   st_memo_shift[r] = shift;
   st_memo_tf[r]    = (int)tf_real;
   st_memo_valor[r] = dir;
   st_memo_usada[r] = true;
   return dir;
  }

// Devuelve +1 (alcista) o -1 (bajista) en la vela 'shift'.
int SupertrendCalcular(int shift, ENUM_TIMEFRAMES tf, int handle_atr, double mult)
  {
   int velas = 300;
   double atr[], close[], high[], low[];
   ArraySetAsSeries(atr, true);
   ArraySetAsSeries(close, true);
   ArraySetAsSeries(high, true);
   ArraySetAsSeries(low, true);

   if(CopyBuffer(handle_atr, 0, shift, velas, atr) < velas) return 0;
   if(CopyClose(_Symbol, tf, shift, velas, close) < velas) return 0;
   if(CopyHigh(_Symbol, tf, shift, velas, high) < velas) return 0;
   if(CopyLow(_Symbol, tf, shift, velas, low) < velas) return 0;

   // Se recorre de la más antigua a la más reciente, que es como se construye.
   //
   // Banda superior: se queda con la nueva si es MÁS BAJA que la anterior o si
   // el cierre anterior la rompió; si no, mantiene la anterior. La inferior, al
   // revés. Así la banda que va por detrás del precio nunca retrocede, que es
   // justo lo que hace del Supertrend un stop que solo aprieta.
   double sup_ant = 0, inf_ant = 0;
   int dir = 1;
   for(int i = velas - 1; i >= 0; i--)
     {
      double medio = (high[i] + low[i]) / 2.0;
      double sup = medio + mult * atr[i];
      double inf = medio - mult * atr[i];
      double cierre_ant = (i + 1 < velas) ? close[i + 1] : close[i];

      if(sup_ant != 0 && !(sup < sup_ant || cierre_ant > sup_ant))
         sup = sup_ant;
      if(inf_ant != 0 && !(inf > inf_ant || cierre_ant < inf_ant))
         inf = inf_ant;

      if(dir == 1 && close[i] < inf)       dir = -1;
      else if(dir == -1 && close[i] > sup) dir = 1;

      sup_ant = sup;
      inf_ant = inf;
     }
   return dir;
  }

double RatioVolumen(int shift)
  {
   ENUM_TIMEFRAMES tf = (TF_Operativa == PERIOD_CURRENT) ? _Period : TF_Operativa;
   long v[];
   ArraySetAsSeries(v, true);
   int n = Volumen_Media_Velas + 1;
   if(CopyTickVolume(_Symbol, tf, shift, n, v) < n)
      return 1.0;
   double suma = 0;
   for(int i = 1; i < n; i++)
      suma += (double)v[i];
   double media = suma / (n - 1);
   if(media <= 0)
      return 1.0;
   return (double)v[0] / media;
  }

//+------------------------------------------------------------------+
//|  Señal de entrada                                                 |
//|  Devuelve  1 = comprar · -1 = vender · 0 = nada                   |
//+------------------------------------------------------------------+
// La señal tampoco cambia dentro de la misma vela cuando se trabaja al cierre:
// se calcula una vez y se reutiliza durante el resto de la vela.
datetime senal_memo_vela = 0;
int      senal_memo_valor = 0;
string   senal_memo_porque = "";

int BuscarSenalCacheada(string &porque)
  {
   ENUM_TIMEFRAMES tf = (TF_Operativa == PERIOD_CURRENT) ? _Period : TF_Operativa;
   datetime vela = iTime(_Symbol, tf, 0);
   if(SoloAlCerrarVela && vela == senal_memo_vela && vela != 0)
     {
      porque = senal_memo_porque;
      return senal_memo_valor;
     }
   senal_memo_valor = BuscarSenal(porque);
   senal_memo_porque = porque;
   senal_memo_vela = vela;
   return senal_memo_valor;
  }

int BuscarSenal(string &porque)
  {
   ENUM_TIMEFRAMES tf = (TF_Operativa == PERIOD_CURRENT) ? _Period : TF_Operativa;
   int s = SoloAlCerrarVela ? 1 : 0;   // vela cerrada = 1

   double atr = LeerBuffer(h_atr, s);
   if(atr <= 0)
     { porque = "sin ATR"; return 0; }

   if(ATR_Minimo_Puntos > 0 && atr / punto < ATR_Minimo_Puntos)
     { porque = StringFormat("mercado demasiado plano (ATR %.0f pts < %.0f)", atr / punto, ATR_Minimo_Puntos); return 0; }

   double close[], high[], low[];
   ArraySetAsSeries(close, true); ArraySetAsSeries(high, true); ArraySetAsSeries(low, true);
   int necesarias = MathMax(Donchian_Entrada, Compresion_Velas) + 5;
   if(CopyClose(_Symbol, tf, s, necesarias, close) < necesarias) { porque = "sin datos"; return 0; }
   if(CopyHigh(_Symbol, tf, s, necesarias, high) < necesarias)   { porque = "sin datos"; return 0; }
   if(CopyLow(_Symbol, tf, s, necesarias, low) < necesarias)     { porque = "sin datos"; return 0; }

   int senal = 0;

   switch(Estrategia)
     {
      case EST_SUPERTREND_GIRO:
        {
         int dir_ahora = SupertrendDireccion(s, tf, h_atr_st, ST_Multiplicador);
         int dir_antes = SupertrendDireccion(s + 1, tf, h_atr_st, ST_Multiplicador);
         if(dir_ahora != 0 && dir_antes != 0 && dir_ahora != dir_antes)
           {
            senal = dir_ahora;
            porque = StringFormat("Supertrend gira a %s", dir_ahora > 0 ? "alcista" : "bajista");
           }
         break;
        }

      case EST_SUPERTREND_PULLBACK:
        {
         int dir = SupertrendDireccion(s, tf, h_atr_st, ST_Multiplicador);
         double ema = LeerBuffer(h_ema_rapida, s);
         if(dir > 0 && low[0] <= ema && close[0] > ema)
           { senal = 1; porque = "Supertrend alcista + retroceso a la EMA"; }
         else if(dir < 0 && high[0] >= ema && close[0] < ema)
           { senal = -1; porque = "Supertrend bajista + retroceso a la EMA"; }
         break;
        }

      case EST_COMPRESION:
        {
         // Rango estrecho que se va estrechando (triángulo) y se rompe.
         double maxi = high[1], mini = low[1];
         for(int i = 1; i <= Compresion_Velas; i++)
           {
            maxi = MathMax(maxi, high[i]);
            mini = MathMin(mini, low[i]);
           }
         bool comprimido = (maxi - mini) < Compresion_MaxATR * atr;
         if(comprimido && close[0] > maxi)
           { senal = 1; porque = StringFormat("rotura al alza de un rango de %d velas", Compresion_Velas); }
         else if(comprimido && close[0] < mini)
           { senal = -1; porque = StringFormat("rotura a la baja de un rango de %d velas", Compresion_Velas); }
         break;
        }

      case EST_CRUCE_EMA:
        {
         double ema_ahora = LeerBuffer(h_ema_rapida, s);
         double ema_antes = LeerBuffer(h_ema_rapida, s + 1);
         if(close[1] <= ema_antes && close[0] > ema_ahora)
           { senal = 1; porque = StringFormat("el precio cruza al alza la EMA %d", EMA_Rapida); }
         else if(close[1] >= ema_antes && close[0] < ema_ahora)
           { senal = -1; porque = StringFormat("el precio cruza a la baja la EMA %d", EMA_Rapida); }
         break;
        }

      case EST_CANAL_DONCHIAN:
        {
         double maxi = high[1], mini = low[1];
         for(int i = 1; i <= Donchian_Entrada; i++)
           {
            maxi = MathMax(maxi, high[i]);
            mini = MathMin(mini, low[i]);
           }
         if(close[0] > maxi)      { senal = 1;  porque = StringFormat("rotura del canal de %d velas", Donchian_Entrada); }
         else if(close[0] < mini) { senal = -1; porque = StringFormat("perforación del canal de %d velas", Donchian_Entrada); }
         break;
        }
     }

   if(senal == 0)
      return 0;

   // ── Filtros de confirmación ─────────────────────────────────────────
   if(Filtro_Volumen)
     {
      double ratio = RatioVolumen(s);
      if(ratio < Volumen_Minimo_Ratio)
        {
         porque = StringFormat("%s · descartada: volumen flojo (%.2f < %.2f)", porque, ratio, Volumen_Minimo_Ratio);
         return 0;
        }
      porque = StringFormat("%s · volumen x%.2f", porque, ratio);
     }

   if(Filtro_Tendencia)
     {
      double ema_lenta = LeerBuffer(h_ema_lenta, s);
      if(ema_lenta > 0 && ((senal > 0 && close[0] < ema_lenta) || (senal < 0 && close[0] > ema_lenta)))
        {
         porque = StringFormat("%s · descartada: va contra la EMA %d", porque, EMA_Lenta);
         return 0;
        }
     }

   if(Filtro_Supertrend)
     {
      int dir = SupertrendDireccion(s, tf, h_atr_st, ST_Multiplicador);
      if(dir != senal)
        {
         porque = StringFormat("%s · descartada: el Supertrend no acompaña", porque);
         return 0;
        }
     }

   if(Filtro_TF_Superior && h_atr_sup != INVALID_HANDLE)
     {
      int dir_sup = SupertrendDireccion(1, TF_Superior, h_atr_sup, ST_Multiplicador);
      if(dir_sup != senal)
        {
         porque = StringFormat("%s · descartada: %s no acompaña", porque, EnumToString(TF_Superior));
         return 0;
        }
     }

   return senal;
  }

//+------------------------------------------------------------------+
//|  Horario, spread y noticias                                       |
//+------------------------------------------------------------------+
bool HorarioPermitido(string &porque)
  {
   MqlDateTime d;
   TimeToStruct(HoraServidorAUTC(TimeCurrent()), d);

   if(d.day_of_week == 0 || d.day_of_week == 6)
     { porque = "fin de semana"; return false; }

   if(Evitar_Viernes_Tarde && d.day_of_week == 5 && d.hour >= Viernes_Cierre_Hora_UTC)
     { porque = "viernes por la tarde (se evita quedarse abierto al cierre)"; return false; }

   if(Sesion == SES_LONDRES_NY && (d.hour < 7 || d.hour >= 21))
     { porque = "fuera de Londres/Nueva York"; return false; }
   if(Sesion == SES_SOLO_NY && (d.hour < 13 || d.hour >= 21))
     { porque = "fuera de Nueva York"; return false; }

   return true;
  }

bool SpreadAceptable(string &porque)
  {
   if(Spread_Maximo_Puntos <= 0)
      return true;
   double spread = (double)SymbolInfoInteger(_Symbol, SYMBOL_SPREAD);
   if(spread > Spread_Maximo_Puntos)
     {
      porque = StringFormat("spread demasiado alto (%.0f > %.0f puntos)", spread, Spread_Maximo_Puntos);
      return false;
     }
   return true;
  }

// Noticias del calendario del propio terminal. En el Probador el calendario
// está disponible, así que el filtro también se puede medir en el backtest.
void CargarNoticias()
  {
   if(!Filtro_Noticias)
      return;
   if(noticias_cargadas > 0 && TimeCurrent() - noticias_cargadas < 3600)
      return;
   noticias_cargadas = TimeCurrent();
   ArrayResize(noticias, 0);
   n_noticias = 0;

#ifdef __MQL5__
   MqlCalendarValue valores[];
   datetime desde = TimeCurrent() - 86400;
   datetime hasta = TimeCurrent() + 3 * 86400;
   string div1 = StringSubstr(_Symbol, 0, 3);
   string div2 = StringSubstr(_Symbol, 3, 3);

   if(CalendarValueHistory(valores, desde, hasta, NULL, NULL))
     {
      for(int i = 0; i < ArraySize(valores); i++)
        {
         MqlCalendarEvent ev;
         if(!CalendarEventById(valores[i].event_id, ev))
            continue;
         if(ev.importance != CALENDAR_IMPORTANCE_HIGH)
            continue;
         MqlCalendarCountry pais;
         if(!CalendarCountryById(ev.country_id, pais))
            continue;
         // Solo las noticias de las divisas de este par (o del dólar, que mueve todo).
         if(pais.currency != div1 && pais.currency != div2 && pais.currency != "USD")
            continue;
         ArrayResize(noticias, n_noticias + 1);
         noticias[n_noticias++] = valores[i].time;
        }
     }
#endif
  }

bool HayNoticiaCerca(string &porque)
  {
   if(!Filtro_Noticias)
      return false;
   CargarNoticias();
   datetime ahora = AhoraUTC();
   for(int i = 0; i < n_noticias; i++)
     {
      if(ahora >= noticias[i] - ef_noticias_antes * 60 &&
         ahora <= noticias[i] + ef_noticias_despues * 60)
        {
         porque = "hay una noticia importante a menos de " + (string)ef_noticias_antes + " minutos";
         return true;
        }
     }
   return false;
  }

//+------------------------------------------------------------------+
//|  Tamaño de la posición                                            |
//|                                                                   |
//|  Calculado con el valor real del tick del símbolo, no con un       |
//|  "10 dólares por pip" supuesto: en cruces sin dólar y en metales   |
//|  ese supuesto se equivoca, y equivocarse aquí es arriesgar el      |
//|  doble de lo que creías.                                          |
//+------------------------------------------------------------------+
double CalcularLotes(double entrada, double sl)
  {
   if(Lote_Fijo > 0)
      return NormalizarLotes(Lote_Fijo);

   double distancia = MathAbs(entrada - sl);
   if(distancia <= 0)
      return 0;

   double balance = AccountInfoDouble(ACCOUNT_BALANCE);
   double riesgo_dinero = balance * ef_riesgo_pct / 100.0;

   double valor_tick = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double tam_tick   = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   if(valor_tick <= 0 || tam_tick <= 0)
      return 0;

   double perdida_por_lote = (distancia / tam_tick) * valor_tick;
   if(perdida_por_lote <= 0)
      return 0;

   double lotes = riesgo_dinero / perdida_por_lote;
   return NormalizarLotes(MathMin(lotes, Lote_Maximo));
  }

double NormalizarLotes(double lotes)
  {
   double minimo = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maximo = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double paso   = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   if(paso <= 0) paso = 0.01;
   lotes = MathFloor(lotes / paso) * paso;
   lotes = MathMax(minimo, MathMin(maximo, lotes));
   return NormalizeDouble(lotes, 2);
  }

// Respeta la distancia mínima que exige el bróker para stops y objetivos.
double AjustarDistanciaMinima(double precio, double referencia, bool por_encima)
  {
   long nivel = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   if(nivel <= 0)
      return NormalizarPrecio(precio);
   double minimo = nivel * punto;
   if(por_encima && precio - referencia < minimo)
      precio = referencia + minimo;
   if(!por_encima && referencia - precio < minimo)
      precio = referencia - minimo;
   return NormalizarPrecio(precio);
  }

//+------------------------------------------------------------------+
//|  Posiciones de este experto                                       |
//+------------------------------------------------------------------+
int MisPosiciones()
  {
   int n = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      if(!posinfo.SelectByIndex(i))
         continue;
      if(posinfo.Symbol() == _Symbol && posinfo.Magic() == Magic)
         n++;
     }
   return n;
  }

// ¿Hay algo abierto en este símbolo que NO sea de este experto? Si el usuario
// tiene una operación manual puesta, el experto no se mete encima.
bool HayPosicionAjena()
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      if(!posinfo.SelectByIndex(i))
         continue;
      if(posinfo.Symbol() == _Symbol && posinfo.Magic() != Magic)
         return true;
     }
   return false;
  }

//+------------------------------------------------------------------+
//|  Abrir                                                            |
//+------------------------------------------------------------------+
bool AbrirPosicion(int senal, string porque)
  {
   siminfo.RefreshRates();
   double entrada = (senal > 0) ? siminfo.Ask() : siminfo.Bid();
   int s = SoloAlCerrarVela ? 1 : 0;
   double atr = LeerBuffer(h_atr, s);
   if(atr <= 0 || entrada <= 0)
      return false;

   double sl = (senal > 0) ? entrada - SL_ATR * atr : entrada + SL_ATR * atr;
   sl = AjustarDistanciaMinima(sl, entrada, senal < 0);

   double riesgo = MathAbs(entrada - sl);
   double tp = 0;
   if(TipoSalida == SAL_TP_FIJO && TP_R > 0)
     {
      tp = (senal > 0) ? entrada + TP_R * riesgo : entrada - TP_R * riesgo;
      tp = AjustarDistanciaMinima(tp, entrada, senal > 0);
     }

   // Última barrera: nunca, bajo ningún concepto, una orden sin stop o con el
   // stop del lado equivocado.
   if(sl <= 0 || (senal > 0 && sl >= entrada) || (senal < 0 && sl <= entrada))
     {
      Print("[AvizorBot] Entrada CANCELADA: stop inválido (entrada ", entrada, " sl ", sl, ")");
      return false;
     }

   double lotes = CalcularLotes(entrada, sl);
   if(lotes <= 0)
     {
      Print("[AvizorBot] Entrada CANCELADA: no se pudo calcular un tamaño válido.");
      return false;
     }

   // ── Visto bueno de la Mesa IA ───────────────────────────────────────
   if(PuenteActivo() && IA_ObligatoriaParaAbrir)
     {
      string respuesta = "";
      if(!PedirVistoBuenoIA(senal, entrada, sl, tp, lotes, porque, respuesta))
        {
         Log("Entrada descartada por la Mesa IA: " + respuesta);
         return false;
        }
      porque = porque + " · IA: " + respuesta;
     }

   string comentario = "AvizorBot";
   bool ok = (senal > 0)
             ? trade.Buy(lotes, _Symbol, 0, sl, tp, comentario)
             : trade.Sell(lotes, _Symbol, 0, sl, tp, comentario);

   if(!ok)
     {
      Print("[AvizorBot] Error al abrir: ", trade.ResultRetcode(), " ", trade.ResultRetcodeDescription());
      return false;
     }

   ops_hoy++;
   ultima_entrada = TimeCurrent();
   Log(StringFormat("%s %.2f lotes · entrada %s · SL %s · TP %s · %s",
                    senal > 0 ? "COMPRA" : "VENTA", lotes,
                    DoubleToString(entrada, digitos), DoubleToString(sl, digitos),
                    DoubleToString(tp, digitos), porque));

   if(PuenteActivo())
      AvisarWeb(senal > 0 ? "BUY" : "SELL", porque);

   return true;
  }

//+------------------------------------------------------------------+
//|  Gestión de lo abierto: breakeven, trailing, salidas              |
//+------------------------------------------------------------------+
void GestionarPosiciones()
  {
   int s = SoloAlCerrarVela ? 1 : 0;
   double atr = LeerBuffer(h_atr, s);
   if(atr <= 0)
      return;

   siminfo.RefreshRates();

   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      if(!posinfo.SelectByIndex(i))
         continue;
      if(posinfo.Symbol() != _Symbol || posinfo.Magic() != Magic)
         continue;

      bool   es_compra = (posinfo.PositionType() == POSITION_TYPE_BUY);
      double entrada   = posinfo.PriceOpen();
      double sl        = posinfo.StopLoss();
      double tp        = posinfo.TakeProfit();
      double precio    = es_compra ? siminfo.Bid() : siminfo.Ask();
      ulong  ticket    = posinfo.Ticket();
      int    segundos  = (int)(TimeCurrent() - posinfo.Time());

      // Si una posición aparece sin stop (fallo del bróker, cierre parcial raro,
      // orden puesta a mano), se le pone uno inmediatamente. Una posición sin
      // stop es la forma más rápida de perder una cuenta de fondeo.
      if(sl <= 0)
        {
         double sl_emergencia = es_compra ? entrada - SL_ATR * atr : entrada + SL_ATR * atr;
         sl_emergencia = AjustarDistanciaMinima(sl_emergencia, precio, !es_compra);
         if(trade.PositionModify(ticket, sl_emergencia, tp))
            Print("[AvizorBot] Posición ", ticket, " estaba SIN STOP: se le ha puesto en ", sl_emergencia);
         continue;
        }

      double riesgo = MathAbs(entrada - sl);
      if(riesgo <= 0)
         continue;
      double avance = es_compra ? (precio - entrada) : (entrada - precio);
      double r_actual = avance / riesgo;

      // ── Tiempo mínimo en mercado (regla antiscalping de las firmas) ────
      // Upcomers y otras prohíben las operaciones de menos de 2 minutos. Si no
      // ha pasado el tiempo mínimo, no se cierra nada por decisión propia: solo
      // el stop y el objetivo, que son del bróker, pueden sacarnos antes.
      bool puede_cerrarse = (segundos >= ef_min_segundos);

      // ── Breakeven ─────────────────────────────────────────────────────
      if(Usar_Breakeven && r_actual >= Breakeven_En_R)
        {
         double nuevo = es_compra
                        ? entrada + Breakeven_Colchon_R * riesgo
                        : entrada - Breakeven_Colchon_R * riesgo;
         if(MejorQueElActual(es_compra, nuevo, sl))
           {
            nuevo = AjustarDistanciaMinima(nuevo, precio, !es_compra);
            if(MejorQueElActual(es_compra, nuevo, sl) && trade.PositionModify(ticket, nuevo, tp))
              {
               Log(StringFormat("Stop a entrada en %I64u (+%.2fR)", ticket, r_actual));
               sl = nuevo;
              }
           }
        }

      // ── Trailing ──────────────────────────────────────────────────────
      if(Usar_Trailing && r_actual >= Trailing_Desde_R)
        {
         double nuevo = es_compra ? precio - Trailing_ATR * atr : precio + Trailing_ATR * atr;
         if(MejorQueElActual(es_compra, nuevo, sl))
           {
            nuevo = AjustarDistanciaMinima(nuevo, precio, !es_compra);
            if(MejorQueElActual(es_compra, nuevo, sl) && trade.PositionModify(ticket, nuevo, tp))
               sl = nuevo;
           }
        }

      // ── Salida por señal contraria ────────────────────────────────────
      if(TipoSalida == SAL_SENAL_CONTRARIA && puede_cerrarse)
        {
         string porque = "";
         int senal = BuscarSenalCacheada(porque);
         bool contraria = (es_compra && senal < 0) || (!es_compra && senal > 0);
         if(!contraria && Estrategia == EST_CANAL_DONCHIAN)
            contraria = CanalDeSalidaRoto(es_compra);
         if(contraria)
           {
            trade.PositionClose(ticket);
            Log(StringFormat("Cerrada %I64u por señal contraria (%.2fR)", ticket, r_actual));
            continue;
           }
        }

      // ── Cierre por tiempo ─────────────────────────────────────────────
      if(Cerrar_Tras_Velas > 0 && puede_cerrarse)
        {
         ENUM_TIMEFRAMES tf = (TF_Operativa == PERIOD_CURRENT) ? _Period : TF_Operativa;
         int segundos_vela = PeriodSeconds(tf);
         if(segundos_vela > 0 && segundos >= Cerrar_Tras_Velas * segundos_vela)
           {
            trade.PositionClose(ticket);
            Log(StringFormat("Cerrada %I64u por tiempo (%d velas, %.2fR)", ticket, Cerrar_Tras_Velas, r_actual));
           }
        }
     }
  }

bool MejorQueElActual(bool es_compra, double nuevo, double actual)
  {
   // Un stop solo se mueve A FAVOR. Nunca se aleja. Ni la IA puede saltárselo.
   if(nuevo <= 0)
      return false;
   if(es_compra)
      return (actual <= 0 || nuevo > actual + punto);
   return (actual <= 0 || nuevo < actual - punto);
  }

bool CanalDeSalidaRoto(bool es_compra)
  {
   ENUM_TIMEFRAMES tf = (TF_Operativa == PERIOD_CURRENT) ? _Period : TF_Operativa;
   double high[], low[], close[];
   ArraySetAsSeries(high, true); ArraySetAsSeries(low, true); ArraySetAsSeries(close, true);
   int n = Donchian_Salida + 2;
   if(CopyHigh(_Symbol, tf, 1, n, high) < n) return false;
   if(CopyLow(_Symbol, tf, 1, n, low) < n) return false;
   if(CopyClose(_Symbol, tf, 1, 1, close) < 1) return false;

   double maxi = high[1], mini = low[1];
   for(int i = 1; i < n; i++)
     {
      maxi = MathMax(maxi, high[i]);
      mini = MathMin(mini, low[i]);
     }
   return es_compra ? (close[0] < mini) : (close[0] > maxi);
  }

//+------------------------------------------------------------------+
//|  Puente con la web (nunca activo en el Probador)                  |
//+------------------------------------------------------------------+
bool LlamarBackend(string ruta, string metodo, string cuerpo, string &respuesta)
  {
   if(!PuenteActivo())
      return false;

   string cabeceras = "Content-Type: application/json\r\n";
   if(StringLen(Clave_EA) > 0)
      cabeceras += "X-EA-Key: " + Clave_EA + "\r\n";

   char datos[], resultado[];
   string cabeceras_resp = "";
   if(StringLen(cuerpo) > 0)
      StringToCharArray(cuerpo, datos, 0, StringLen(cuerpo), CP_UTF8);

   ResetLastError();
   int codigo = WebRequest(metodo, URL_Backend + ruta, cabeceras,
                           IA_Timeout_Segundos * 1000, datos, resultado, cabeceras_resp);
   if(codigo == -1)
     {
      int err = GetLastError();
      if(err == 4014 || err == 4060)
         Print("[AvizorBot] Hay que permitir la URL ", URL_Backend,
               " en Herramientas > Opciones > Asesores Expertos > Permitir WebRequest.");
      else
         Print("[AvizorBot] Error de conexión con la web: ", err);
      return false;
     }
   respuesta = CharArrayToString(resultado, 0, WHOLE_ARRAY, CP_UTF8);
   if(codigo == 401)
     {
      Print("[AvizorBot] El servidor rechaza la clave del EA. Revisa el parámetro Clave_EA.");
      return false;
     }
   return (codigo >= 200 && codigo < 300);
  }

// Lector de JSON mínimo: busca "clave": y devuelve el valor. No pretende ser un
// parser completo, pero sí entiende comillas escapadas y corchetes dentro del
// texto, que es justo lo que rompía al puente anterior.
string LeerCampo(string json, string clave)
  {
   string patron = "\"" + clave + "\"";
   int p = StringFind(json, patron);
   if(p < 0)
      return "";
   p = StringFind(json, ":", p + StringLen(patron));
   if(p < 0)
      return "";
   p++;
   while(p < StringLen(json) && (StringGetCharacter(json, p) == ' ' || StringGetCharacter(json, p) == '\t'))
      p++;
   if(p >= StringLen(json))
      return "";

   if(StringGetCharacter(json, p) == '"')
     {
      p++;
      string valor = "";
      while(p < StringLen(json))
        {
         ushort c = StringGetCharacter(json, p);
         if(c == '\\' && p + 1 < StringLen(json))
           {
            p += 2;
            continue;
           }
         if(c == '"')
            break;
         valor += ShortToString(c);
         p++;
        }
      return valor;
     }

   string valor = "";
   while(p < StringLen(json))
     {
      ushort c = StringGetCharacter(json, p);
      if(c == ',' || c == '}' || c == ']' || c == '\r' || c == '\n')
         break;
      valor += ShortToString(c);
      p++;
     }
   StringTrimLeft(valor);
   StringTrimRight(valor);
   return valor;
  }

bool PedirVistoBuenoIA(int senal, double entrada, double sl, double tp,
                       double lotes, string porque, string &respuesta)
  {
   string cuerpo = StringFormat(
                      "{\"ticker\":\"%s\",\"direccion\":\"%s\",\"entrada\":%s,\"sl\":%s,"
                      "\"tp\":%s,\"lotes\":%.2f,\"timeframe\":\"%s\",\"motivo\":\"%s\","
                      "\"balance\":%.2f,\"equity\":%.2f,\"magic\":%d}",
                      _Symbol, senal > 0 ? "buy" : "sell",
                      DoubleToString(entrada, digitos), DoubleToString(sl, digitos),
                      DoubleToString(tp, digitos), lotes,
                      EnumToString((TF_Operativa == PERIOD_CURRENT) ? _Period : TF_Operativa),
                      porque,
                      AccountInfoDouble(ACCOUNT_BALANCE), AccountInfoDouble(ACCOUNT_EQUITY),
                      (int)Magic);

   string json = "";
   if(!LlamarBackend("/api/mt5/visto-bueno", "POST", cuerpo, json))
     {
      // La web no contesta. Sin aprobación no se abre: es la regla acordada.
      respuesta = "la web no responde, no se abre nada";
      return false;
     }

   string veredicto = LeerCampo(json, "veredicto");
   ultimo_mensaje_ia = LeerCampo(json, "motivo");
   respuesta = veredicto + (StringLen(ultimo_mensaje_ia) > 0 ? " · " + ultimo_mensaje_ia : "");
   return (veredicto == "aprobada");
  }

void AvisarWeb(string evento, string detalle)
  {
   string cuerpo = StringFormat("{\"ticker\":\"%s\",\"evento\":\"%s\",\"detalle\":\"%s\",\"magic\":%d}",
                                _Symbol, evento, detalle, (int)Magic);
   string r = "";
   LlamarBackend("/api/mt5/evento", "POST", cuerpo, r);
  }

void EnviarHeartbeat()
  {
   if(!PuenteActivo())
      return;
   if(TimeCurrent() - ultimo_heartbeat < Heartbeat_Segundos)
      return;
   ultimo_heartbeat = TimeCurrent();

   string posiciones = "";
   for(int i = 0; i < PositionsTotal(); i++)
     {
      if(!posinfo.SelectByIndex(i))
         continue;
      if(posinfo.Symbol() != _Symbol)
         continue;
      if(StringLen(posiciones) > 0)
         posiciones += ",";
      posiciones += StringFormat(
                       "{\"ticket\":%I64u,\"symbol\":\"%s\",\"type\":\"%s\",\"volume\":%.2f,"
                       "\"open_price\":%s,\"sl\":%s,\"tp\":%s,\"profit\":%.2f,\"swap\":%.2f,"
                       "\"magic\":%d,\"open_time\":\"%s\"}",
                       posinfo.Ticket(), posinfo.Symbol(),
                       posinfo.PositionType() == POSITION_TYPE_BUY ? "BUY" : "SELL",
                       posinfo.Volume(), DoubleToString(posinfo.PriceOpen(), digitos),
                       DoubleToString(posinfo.StopLoss(), digitos),
                       DoubleToString(posinfo.TakeProfit(), digitos),
                       posinfo.Profit(), posinfo.Swap(), (int)posinfo.Magic(),
                       TimeToString(posinfo.Time(), TIME_DATE | TIME_SECONDS));
     }

   string cuerpo = StringFormat(
                      "{\"account_no\":\"%I64d\",\"balance\":%.2f,\"equity\":%.2f,\"margin\":%.2f,"
                      "\"free_margin\":%.2f,\"positions\":[%s]}",
                      AccountInfoInteger(ACCOUNT_LOGIN),
                      AccountInfoDouble(ACCOUNT_BALANCE), AccountInfoDouble(ACCOUNT_EQUITY),
                      AccountInfoDouble(ACCOUNT_MARGIN), AccountInfoDouble(ACCOUNT_MARGIN_FREE),
                      posiciones);

   string r = "";
   LlamarBackend("/api/mt5/heartbeat", "POST", cuerpo, r);
  }

// Órdenes que manda la web. Nunca abren nada que rompa las reglas de arriba:
// pasan por los mismos controles que una señal propia.
void SondearOrdenesWeb()
  {
   if(!PuenteActivo() || !Aceptar_Ordenes_Web)
      return;
   if(TimeCurrent() - ultimo_sondeo_web < 5)
      return;
   ultimo_sondeo_web = TimeCurrent();

   string json = "";
   if(!LlamarBackend("/api/mt5/pending", "GET", "", json))
      return;
   if(StringFind(json, "\"id\"") < 0)
      return;

   // Las órdenes vienen como objetos dentro de "orders":[...]. Se trocea por
   // "id", que siempre abre cada orden, en vez de buscar el primer ']' (que era
   // lo que hacía el puente viejo y lo que lo rompía en cuanto el texto
   // explicativo traía un corchete).
   string partes[];
   int n = StringSplit(json, StringGetCharacter("{", 0), partes);
   for(int i = 0; i < n; i++)
     {
      if(StringFind(partes[i], "\"id\"") < 0)
         continue;
      ProcesarOrdenWeb(partes[i]);
     }
  }

void ProcesarOrdenWeb(string orden)
  {
   string id     = LeerCampo(orden, "id");
   string tipo   = LeerCampo(orden, "tipo");
   string simbolo= LeerCampo(orden, "ticker");
   string dir    = LeerCampo(orden, "direction");
   double sl     = StringToDouble(LeerCampo(orden, "stop_loss"));
   double tp     = StringToDouble(LeerCampo(orden, "take_profit"));
   double lotes  = StringToDouble(LeerCampo(orden, "lot_size"));

   if(StringLen(id) == 0 || simbolo != _Symbol)
      return;

   if(tipo == "close" || tipo == "modify")
     {
      if(!Aceptar_Cierres_Web)
         return;
      GestionarOrdenWebSobrePosicion(id, tipo, sl, tp);
      return;
     }

   // El plan de la Mesa ya no entra siempre a mercado: la mayoría de las veces
   // deja una orden esperando en un nivel. Si aquí se descartara todo lo que no
   // fuera "market", esas órdenes no llegarían nunca al terminal y todo el
   // trabajo de calcular la entrada sobre la estructura no serviría de nada.
   if(tipo != "market" && tipo != "limit" && tipo != "stop")
      return;

   // Una orden de la web pasa exactamente por los mismos filtros de riesgo que
   // una señal propia. La web no puede saltarse el límite diario ni el máximo
   // de operaciones por mucho que lo pida.
   string motivo = "";
   if(CuentaBloqueada())
     { ConfirmarWeb(id, 0, 0, "cuenta parada por regla de riesgo: " + motivo_parada); return; }
   if(MisPosiciones() >= ef_max_posiciones)
     { ConfirmarWeb(id, 0, 0, "ya hay el máximo de posiciones abiertas"); return; }
   if(ops_hoy >= ef_max_ops_dia)
     { ConfirmarWeb(id, 0, 0, "máximo de operaciones diarias alcanzado"); return; }
   if(!HorarioPermitido(motivo) || !SpreadAceptable(motivo) || HayNoticiaCerca(motivo))
     { ConfirmarWeb(id, 0, 0, "bloqueado: " + motivo); return; }
   if(sl <= 0)
     { ConfirmarWeb(id, 0, 0, "la orden llegaba sin stop-loss: rechazada"); return; }

   siminfo.RefreshRates();
   int senal = (dir == "buy") ? 1 : -1;
   double mercado = (senal > 0) ? siminfo.Ask() : siminfo.Bid();

   // En una orden en espera, el precio que manda es el del plan, no el de ahora.
   double precio_orden = StringToDouble(LeerCampo(orden, "entry_price"));
   double entrada = (tipo == "market" || precio_orden <= 0) ? mercado : precio_orden;

   if((senal > 0 && sl >= entrada) || (senal < 0 && sl <= entrada))
     { ConfirmarWeb(id, 0, 0, "el stop venía del lado equivocado: rechazada"); return; }

   // Coherencia de la orden en espera: un LIMIT de compra tiene que estar POR
   // DEBAJO del precio y un STOP de compra POR ENCIMA. Si llega al revés, el
   // bróker la rechazaría con un error críptico; mejor decir qué pasa.
   if(tipo == "limit" && ((senal > 0 && entrada >= mercado) || (senal < 0 && entrada <= mercado)))
     {
      ConfirmarWeb(id, 0, 0, StringFormat("orden LIMIT con el precio del lado equivocado (%s vs mercado %s)",
                                          DoubleToString(entrada, digitos), DoubleToString(mercado, digitos)));
      return;
     }
   if(tipo == "stop" && ((senal > 0 && entrada <= mercado) || (senal < 0 && entrada >= mercado)))
     {
      ConfirmarWeb(id, 0, 0, StringFormat("orden STOP con el precio del lado equivocado (%s vs mercado %s)",
                                          DoubleToString(entrada, digitos), DoubleToString(mercado, digitos)));
      return;
     }
   // El bróker exige una distancia mínima para las órdenes en espera.
   if(tipo != "market")
     {
      long nivel_min = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
      if(nivel_min > 0 && MathAbs(entrada - mercado) < nivel_min * punto)
        {
         ConfirmarWeb(id, 0, 0, StringFormat("la orden queda a menos de la distancia mínima que exige el bróker (%d puntos)",
                                             (int)nivel_min));
         return;
        }
     }

   if(lotes <= 0)
      lotes = CalcularLotes(entrada, sl);
   // Aunque la web pida más, nunca por encima del riesgo configurado aquí.
   double tope = CalcularLotes(entrada, sl);
   if(tope > 0 && lotes > tope)
     {
      Log(StringFormat("La web pedía %.2f lotes; se reduce a %.2f por el riesgo configurado", lotes, tope));
      lotes = tope;
     }
   lotes = NormalizarLotes(lotes);
   if(lotes <= 0)
     { ConfirmarWeb(id, 0, 0, "tamaño inválido"); return; }

   double psl = NormalizarPrecio(sl);
   double ptp = NormalizarPrecio(tp);
   double pen = NormalizarPrecio(entrada);
   bool ok = false;

   if(tipo == "market")
     {
      ok = (senal > 0) ? trade.Buy(lotes, _Symbol, 0, psl, ptp, "AvizorBot web")
                       : trade.Sell(lotes, _Symbol, 0, psl, ptp, "AvizorBot web");
     }
   else
     {
      // Las órdenes en espera caducan solas: si el precio no llega al nivel
      // dentro del plazo, se retiran. Una orden olvidada que salta tres días
      // después, con la estructura ya cambiada, es una entrada a ciegas.
      datetime caduca = TimeCurrent() + (datetime)(MathMax(1, Caducidad_Orden_Horas) * 3600);
      if(tipo == "limit")
         ok = (senal > 0) ? trade.BuyLimit(lotes, pen, _Symbol, psl, ptp, ORDER_TIME_SPECIFIED, caduca, "AvizorBot web")
                          : trade.SellLimit(lotes, pen, _Symbol, psl, ptp, ORDER_TIME_SPECIFIED, caduca, "AvizorBot web");
      else
         ok = (senal > 0) ? trade.BuyStop(lotes, pen, _Symbol, psl, ptp, ORDER_TIME_SPECIFIED, caduca, "AvizorBot web")
                          : trade.SellStop(lotes, pen, _Symbol, psl, ptp, ORDER_TIME_SPECIFIED, caduca, "AvizorBot web");

      // Algunos brókeres no admiten caducidad por fecha. Se reintenta sin ella.
      if(!ok && trade.ResultRetcode() == TRADE_RETCODE_INVALID_EXPIRATION)
        {
         Log("El bróker no admite caducidad por fecha en órdenes en espera: se envía sin caducidad.");
         if(tipo == "limit")
            ok = (senal > 0) ? trade.BuyLimit(lotes, pen, _Symbol, psl, ptp, ORDER_TIME_GTC, 0, "AvizorBot web")
                             : trade.SellLimit(lotes, pen, _Symbol, psl, ptp, ORDER_TIME_GTC, 0, "AvizorBot web");
         else
            ok = (senal > 0) ? trade.BuyStop(lotes, pen, _Symbol, psl, ptp, ORDER_TIME_GTC, 0, "AvizorBot web")
                             : trade.SellStop(lotes, pen, _Symbol, psl, ptp, ORDER_TIME_GTC, 0, "AvizorBot web");
        }
     }

   if(ok)
     {
      // Solo una orden ya EJECUTADA cuenta como operación del día. Una orden en
      // espera todavía no ha abierto nada: contarla gastaría el cupo diario con
      // órdenes que a lo mejor nunca llegan a saltar.
      if(tipo == "market")
        {
         ops_hoy++;
         ultima_entrada = TimeCurrent();
        }
      ConfirmarWeb(id, (long)trade.ResultOrder(), trade.ResultPrice(), "");
      Log(StringFormat("Orden de la web %s: %s %.2f lotes%s", tipo, dir, lotes,
                       tipo == "market" ? "" : " en espera en " + DoubleToString(pen, digitos)));
     }
   else
      ConfirmarWeb(id, 0, 0, StringFormat("error %d: %s", trade.ResultRetcode(), trade.ResultRetcodeDescription()));
  }

void GestionarOrdenWebSobrePosicion(string id, string tipo, double sl, double tp)
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      if(!posinfo.SelectByIndex(i))
         continue;
      if(posinfo.Symbol() != _Symbol || posinfo.Magic() != Magic)
         continue;

      ulong ticket = posinfo.Ticket();
      if(tipo == "close")
        {
         int segundos = (int)(TimeCurrent() - posinfo.Time());
         if(segundos < ef_min_segundos)
           {
            ConfirmarWeb(id, 0, 0, StringFormat("aún no se puede cerrar: faltan %d s para el mínimo",
                                                ef_min_segundos - segundos));
            return;
           }
         if(trade.PositionClose(ticket))
            ConfirmarWeb(id, (long)ticket, trade.ResultPrice(), "");
         else
            ConfirmarWeb(id, 0, 0, trade.ResultRetcodeDescription());
         return;
        }

      // modify: el stop solo se acepta si MEJORA la posición. La web (y la IA
      // detrás) no puede alejar un stop ni quitarlo, diga lo que diga.
      bool es_compra = (posinfo.PositionType() == POSITION_TYPE_BUY);
      if(!MejorQueElActual(es_compra, sl, posinfo.StopLoss()))
        {
         ConfirmarWeb(id, 0, 0, "el stop propuesto no mejora el actual: rechazado");
         return;
        }
      double tp_final = (tp > 0) ? tp : posinfo.TakeProfit();
      if(trade.PositionModify(ticket, NormalizarPrecio(sl), NormalizarPrecio(tp_final)))
        {
         ConfirmarWeb(id, (long)ticket, sl, "");
         Log(StringFormat("Stop de %I64u movido a %s por indicación de la Mesa",
                          ticket, DoubleToString(sl, digitos)));
        }
      else
         ConfirmarWeb(id, 0, 0, trade.ResultRetcodeDescription());
      return;
     }
   ConfirmarWeb(id, 0, 0, "no hay posición de este experto para ese símbolo");
  }

void ConfirmarWeb(string id, long ticket, double precio, string error)
  {
   string cuerpo = StringFormat("{\"signal_id\":\"%s\",\"ticket\":%I64d,\"executed_price\":%s%s}",
                                id, ticket, DoubleToString(precio, digitos),
                                StringLen(error) > 0 ? ",\"error\":\"" + error + "\"" : "");
   string r = "";
   LlamarBackend("/api/mt5/confirm", "POST", cuerpo, r);
   if(StringLen(error) > 0)
      Log("Orden " + id + " no ejecutada: " + error);
  }

//+------------------------------------------------------------------+
//|  Panel                                                            |
//+------------------------------------------------------------------+
void Etiqueta(string nombre, int fila, string texto, color col)
  {
   string id = "avz_" + nombre;
   if(ObjectFind(0, id) < 0)
     {
      ObjectCreate(0, id, OBJ_LABEL, 0, 0, 0);
      ObjectSetInteger(0, id, OBJPROP_CORNER, CORNER_LEFT_UPPER);
      ObjectSetInteger(0, id, OBJPROP_XDISTANCE, 12);
      ObjectSetInteger(0, id, OBJPROP_FONTSIZE, 9);
      ObjectSetString(0, id, OBJPROP_FONT, "Consolas");
      ObjectSetInteger(0, id, OBJPROP_SELECTABLE, false);
     }
   ObjectSetInteger(0, id, OBJPROP_YDISTANCE, 18 + fila * 15);
   ObjectSetInteger(0, id, OBJPROP_COLOR, col);
   ObjectSetString(0, id, OBJPROP_TEXT, texto);
  }

void DibujarPanel()
  {
   if(!Mostrar_Panel || EnProbador())
      return;

   double equity = AccountInfoDouble(ACCOUNT_EQUITY);
   double perdida_hoy = balance_inicio_dia - equity;
   double limite_diario = balance_inicio_dia * ef_perdida_diaria / 100.0;
   double consumido = (limite_diario > 0) ? perdida_hoy / limite_diario * 100.0 : 0;

   Etiqueta("t", 0, "AvizorBot 2.0 · " + _Symbol, clrGold);
   Etiqueta("e", 1, StringFormat("Equity %.2f   Hoy %+.2f", equity, -perdida_hoy),
            perdida_hoy > 0 ? clrTomato : clrLimeGreen);
   Etiqueta("l", 2, StringFormat("Límite diario consumido: %.0f%%", MathMax(0, consumido)),
            consumido > 60 ? clrTomato : (consumido > 30 ? clrOrange : clrSilver));
   Etiqueta("o", 3, StringFormat("Operaciones hoy: %d/%d   Abiertas: %d   Riesgo %.2f%%",
                                 ops_hoy, ef_max_ops_dia, MisPosiciones(), ef_riesgo_pct), clrSilver);
   Etiqueta("p", 4, PuenteActivo()
            ? (reglas_de_la_web ? "Puente web: conectado · reglas sincronizadas" : "Puente web: conectado")
            : "Puente web: apagado",
            PuenteActivo() ? clrLimeGreen : clrGray);
   Etiqueta("s", 5, parado_por_regla ? ("PARADO: " + motivo_parada) : "Operativo",
            parado_por_regla ? clrRed : clrLimeGreen);
   ChartRedraw();
  }

void OnTimer()
  {
   DibujarPanel();
  }

//+------------------------------------------------------------------+
//|  Bucle principal                                                  |
//+------------------------------------------------------------------+
void OnTick()
  {
   ReiniciarDiaSiToca();

   // 1. Proteger lo que ya está abierto. SIEMPRE lo primero, en cada tick, y
   //    sin depender de la web ni de la IA.
   GestionarPosiciones();

   // 2. Reglas de la firma. Si se cruzan, se cierra todo y no se abre más.
   if(CuentaBloqueada())
      return;

   // 3. Puente: sincronizar reglas, informar y recoger órdenes (nunca en el Probador).
   SincronizarReglas();
   EnviarHeartbeat();
   SondearOrdenesWeb();

   // 4. Buscar entrada nueva, solo al cerrar vela si así está configurado.
   ENUM_TIMEFRAMES tf = (TF_Operativa == PERIOD_CURRENT) ? _Period : TF_Operativa;
   datetime vela = iTime(_Symbol, tf, 0);
   if(SoloAlCerrarVela)
     {
      if(vela == ultima_vela)
         return;
      ultima_vela = vela;
     }

   if(MisPosiciones() >= ef_max_posiciones)
      return;
   if(HayPosicionAjena())
     {
      Log("Hay una posición abierta a mano en este símbolo: el experto no se mete encima.");
      return;
     }
   if(ops_hoy >= ef_max_ops_dia)
      return;
   if(Min_Minutos_Entre_Ops > 0 && ultima_entrada > 0 &&
      TimeCurrent() - ultima_entrada < Min_Minutos_Entre_Ops * 60)
      return;

   string motivo = "";
   if(!HorarioPermitido(motivo))
      return;
   if(!SpreadAceptable(motivo))
      return;
   if(HayNoticiaCerca(motivo))
      return;

   string porque = "";
   int senal = BuscarSenalCacheada(porque);
   if(senal == 0)
     {
      if(StringLen(porque) > 0 && StringFind(porque, "descartada") >= 0)
         Log(porque);
      return;
     }

   AbrirPosicion(senal, porque);
  }
//+------------------------------------------------------------------+
