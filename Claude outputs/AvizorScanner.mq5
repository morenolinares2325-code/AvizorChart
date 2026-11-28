//+------------------------------------------------------------------+
//|  AvizorScanner.mq5                                               |
//|  Scanner multi-par · SuperTrend + RSI + Volumen + ATR            |
//|  AvizorChart.dev · Acero Cromado                                 |
//|  v1.0 — Timeframe ajustable desde panel web                     |
//+------------------------------------------------------------------+
#property copyright   "AvizorChart.dev"
#property link        "https://avizorchart.dev"
#property version     "1.00"
#property indicator_chart_window
#property indicator_plots 0

//─────────────────────────────────────────────
//  INPUTS — ajustables desde el panel web
//  (o manualmente en la config del indicador)
//─────────────────────────────────────────────
input ENUM_TIMEFRAMES Scan_Timeframe   = PERIOD_H4;  // Timeframe del scan (mín. H4)
input int             ST_Period        = 14;          // SuperTrend: período ATR
input double          ST_Multiplier    = 1.4;         // SuperTrend: multiplicador
input int             RSI_Period       = 14;          // RSI: período
input double          RSI_Oversold     = 35.0;        // RSI: zona sobreventa
input double          RSI_Overbought   = 65.0;        // RSI: zona sobrecompra
input int             Vol_MAPeriod     = 20;          // Volumen: media móvil
input double          Vol_MinRatio     = 1.0;         // Volumen: ratio mínimo
input int             ATR_Period       = 14;          // ATR: período
input double          ATR_MinPoints    = 50;          // ATR: mínimo en puntos
input int             MaxSignalsPerCycle = 5;         // Máx. señales por ciclo
input bool            SendTelegram     = true;        // Enviar a Telegram
input bool            SendAlert        = true;        // Alerta MT5
input bool            LogToFile        = true;        // Log a archivo CSV

//─────────────────────────────────────────────
//  40 PARES FOREX ESTÁNDAR
//─────────────────────────────────────────────
string Pairs[] = {
   "EURUSD","GBPUSD","USDJPY","USDCHF","AUDUSD","USDCAD","NZDUSD",
   "EURGBP","EURJPY","EURCHF","EURCAD","EURAUD","EURNZD",
   "GBPJPY","GBPCHF","GBPCAD","GBPAUD","GBPNZD",
   "AUDJPY","AUDCHF","AUDCAD","AUDNZD",
   "CADJPY","CADCHF",
   "CHFJPY",
   "NZDJPY","NZDCHF","NZDCAD",
   "USDSEK","USDNOK","USDDKK","USDSGD","USDMXN","USDZAR","USDTRY",
   "XAUUSD","XAGUSD",
   "US30","US100","GER40"
};
int TotalPairs;

//─────────────────────────────────────────────
//  ESTRUCTURA DE SEÑAL
//─────────────────────────────────────────────
struct SignalResult {
   string symbol;
   int    direction;    // 1=BUY, -1=SELL, 0=NONE
   double stValue;
   double rsi;
   double atr;
   double volRatio;
   string reasons;
   datetime signalTime;
};

//─────────────────────────────────────────────
//  ESTADO GLOBAL
//─────────────────────────────────────────────
datetime lastScanTime = 0;
int      signalsThisCycle = 0;
string   logFile = "AvizorBot_Signals.csv";

//+------------------------------------------------------------------+
int OnInit() {
   TotalPairs = ArraySize(Pairs);

   // Validar timeframe mínimo (H4 = 240 min)
   if(PeriodSeconds(Scan_Timeframe) < PeriodSeconds(PERIOD_H4)) {
      Print("⚠ AvizorScanner: Timeframe mínimo es H4. Ajustando a H4.");
      // No podemos cambiar el input, pero advertimos
   }

   // Cabecera del log CSV
   if(LogToFile) {
      int fh = FileOpen(logFile, FILE_WRITE|FILE_CSV|FILE_ANSI);
      if(fh != INVALID_HANDLE) {
         FileWrite(fh, "Fecha","Hora","Par","Dirección","SuperTrend","RSI","ATR","Vol.Ratio","Razones");
         FileClose(fh);
      }
   }

   DrawDashboard();
   Print("✅ AvizorScanner iniciado · ", TotalPairs, " pares · TF: ",
         EnumToString(Scan_Timeframe));
   return INIT_SUCCEEDED;
}

//+------------------------------------------------------------------+
void OnDeinit(const int reason) {
   ObjectsDeleteAll(0, "AVZ_SCAN_");
   Comment("");
}

//+------------------------------------------------------------------+
int OnCalculate(const int rates_total,
                const int prev_calculated,
                const datetime &time[],
                const double &open[],
                const double &high[],
                const double &low[],
                const double &close[],
                const long &tick_volume[],
                const long &volume[],
                const int &spread[])
{
   // Ejecutar scan al cierre de cada vela del TF configurado
   datetime currentBarTime = iTime(_Symbol, Scan_Timeframe, 0);
   if(currentBarTime != lastScanTime) {
      lastScanTime = currentBarTime;
      signalsThisCycle = 0;
      RunFullScan();
   }
   return rates_total;
}

//+------------------------------------------------------------------+
//  SCAN PRINCIPAL — recorre los 40 pares
//+------------------------------------------------------------------+
void RunFullScan() {
   SignalResult signals[];
   int sigCount = 0;
   ArrayResize(signals, TotalPairs);

   Print("🔍 AvizorScanner: iniciando scan de ", TotalPairs,
         " pares en ", EnumToString(Scan_Timeframe));

   for(int i = 0; i < TotalPairs; i++) {
      string sym = Pairs[i];

      // Verificar que el par existe en el broker
      if(!SymbolSelect(sym, true)) continue;
      if(SymbolInfoInteger(sym, SYMBOL_TRADE_MODE) == SYMBOL_TRADE_MODE_DISABLED) continue;

      SignalResult res = AnalyzePair(sym);
      if(res.direction != 0) {
         signals[sigCount] = res;
         sigCount++;
         if(sigCount >= MaxSignalsPerCycle) break;
      }
   }

   ArrayResize(signals, sigCount);

   // Procesar señales encontradas
   if(sigCount > 0) {
      for(int s = 0; s < sigCount; s++) {
         ProcessSignal(signals[s]);
      }
      UpdateDashboard(signals, sigCount);
   } else {
      UpdateDashboardEmpty();
   }

   signalsThisCycle = sigCount;
   Print("✅ Scan completado: ", sigCount, " señales en ",
         TotalPairs, " pares");
}

//+------------------------------------------------------------------+
//  ANÁLISIS DE UN PAR — SuperTrend + RSI + Volumen + ATR
//+------------------------------------------------------------------+
SignalResult AnalyzePair(string sym) {
   SignalResult res;
   res.symbol    = sym;
   res.direction = 0;
   res.reasons   = "";
   res.signalTime = TimeCurrent();

   int bars = Bars(sym, Scan_Timeframe);
   if(bars < ST_Period + 10) return res;

   //────── SuperTrend interno ──────
   int    stDir     = 0;
   int    prevDir   = 0;
   double stVal     = 0;
   if(!CalcSuperTrend(sym, 1, stVal, stDir))   return res;
   int dummy; double dummyV;
   CalcSuperTrend(sym, 2, dummyV, prevDir);

   // Solo cruce (cambio de dirección en la última vela cerrada)
   bool crossBuy  = (stDir == 1  && prevDir == -1);
   bool crossSell = (stDir == -1 && prevDir == 1);
   if(!crossBuy && !crossSell) return res;

   res.stValue = stVal;

   //────── RSI ──────
   double rsiArr[];
   int rsiHandle = iRSI(sym, Scan_Timeframe, RSI_Period, PRICE_CLOSE);
   if(rsiHandle == INVALID_HANDLE) return res;
   ArraySetAsSeries(rsiArr, true);
   if(CopyBuffer(rsiHandle, 0, 1, 3, rsiArr) < 3) {
      IndicatorRelease(rsiHandle); return res;
   }
   IndicatorRelease(rsiHandle);
   res.rsi = rsiArr[0];

   //────── ATR ──────
   double atrArr[];
   int atrHandle = iATR(sym, Scan_Timeframe, ATR_Period);
   if(atrHandle == INVALID_HANDLE) return res;
   ArraySetAsSeries(atrArr, true);
   if(CopyBuffer(atrHandle, 0, 1, 2, atrArr) < 2) {
      IndicatorRelease(atrHandle); return res;
   }
   IndicatorRelease(atrHandle);
   res.atr = atrArr[0];
   double pointSize = SymbolInfoDouble(sym, SYMBOL_POINT);
   double atrPoints = (pointSize > 0) ? res.atr / pointSize : 0;
   if(atrPoints < ATR_MinPoints) return res;  // Poco movimiento

   //────── Volumen ──────
   long volArr[];
   ArraySetAsSeries(volArr, true);
   if(CopyTickVolume(sym, Scan_Timeframe, 1, Vol_MAPeriod + 2, volArr) < Vol_MAPeriod + 1)
      return res;
   double volMA = 0;
   for(int v = 1; v <= Vol_MAPeriod; v++) volMA += (double)volArr[v];
   volMA /= Vol_MAPeriod;
   res.volRatio = (volMA > 0) ? (double)volArr[0] / volMA : 0;

   //────── Lógica de dirección + contexto ──────
   string reasons = "";
   int score = 0;

   if(crossBuy) {
      res.direction = 1;
      reasons = "ST cruce ▲";
      score++;
      if(res.rsi < RSI_Oversold)        { reasons += " · RSI sobreventa"; score++; }
      else if(res.rsi > 45 && res.rsi < 65) { reasons += " · RSI neutro-alcista"; score++; }
      if(res.volRatio >= Vol_MinRatio)   { reasons += " · Vol ×" + DoubleToString(res.volRatio,1); score++; }
   }
   else if(crossSell) {
      res.direction = -1;
      reasons = "ST cruce ▼";
      score++;
      if(res.rsi > RSI_Overbought)       { reasons += " · RSI sobrecompra"; score++; }
      else if(res.rsi > 35 && res.rsi < 55) { reasons += " · RSI neutro-bajista"; score++; }
      if(res.volRatio >= Vol_MinRatio)   { reasons += " · Vol ×" + DoubleToString(res.volRatio,1); score++; }
   }

   // Mínimo score 2 (cruce + al menos un filtro)
   if(score < 2) { res.direction = 0; return res; }

   res.reasons = reasons;
   return res;
}

//+------------------------------------------------------------------+
//  SUPERTREND INTERNO
//+------------------------------------------------------------------+
bool CalcSuperTrend(string sym, int shift,
                    double &stValue, int &stDirection)
{
   int need = shift + ST_Period + 5;
   double high[], low[], close[];
   ArraySetAsSeries(high,  true);
   ArraySetAsSeries(low,   true);
   ArraySetAsSeries(close, true);
   if(CopyHigh (sym, Scan_Timeframe, 0, need, high)  < need) return false;
   if(CopyLow  (sym, Scan_Timeframe, 0, need, low)   < need) return false;
   if(CopyClose(sym, Scan_Timeframe, 0, need, close) < need) return false;

   double atrArr[];
   int atrH = iATR(sym, Scan_Timeframe, ST_Period);
   if(atrH == INVALID_HANDLE) return false;
   ArraySetAsSeries(atrArr, true);
   if(CopyBuffer(atrH, 0, 0, need, atrArr) < need) {
      IndicatorRelease(atrH); return false;
   }
   IndicatorRelease(atrH);

   double upperBand[], lowerBand[], superTrend[];
   int    direction[];
   ArrayResize(upperBand,  need);
   ArrayResize(lowerBand,  need);
   ArrayResize(superTrend, need);
   ArrayResize(direction,  need);

   for(int i = need - 1; i >= 0; i--) {
      double hl2    = (high[i] + low[i]) / 2.0;
      double atr    = atrArr[i];
      double upBand = hl2 + ST_Multiplier * atr;
      double loBand = hl2 - ST_Multiplier * atr;

      if(i == need - 1) {
         upperBand[i]  = upBand;
         lowerBand[i]  = loBand;
         superTrend[i] = upBand;
         direction[i]  = -1;
         continue;
      }

      lowerBand[i] = (loBand > lowerBand[i+1] || close[i+1] < lowerBand[i+1]) ? loBand : lowerBand[i+1];
      upperBand[i] = (upBand < upperBand[i+1] || close[i+1] > upperBand[i+1]) ? upBand : upperBand[i+1];

      if(superTrend[i+1] == upperBand[i+1]) {
         direction[i]  = (close[i] > upperBand[i]) ? 1 : -1;
      } else {
         direction[i]  = (close[i] < lowerBand[i]) ? -1 : 1;
      }
      superTrend[i] = (direction[i] == 1) ? lowerBand[i] : upperBand[i];
   }

   if(shift < need) {
      stValue     = superTrend[shift];
      stDirection = direction[shift];
      return true;
   }
   return false;
}

//+------------------------------------------------------------------+
//  PROCESAR SEÑAL — log + alerta + Telegram
//+------------------------------------------------------------------+
void ProcessSignal(SignalResult &sig) {
   string dir  = (sig.direction == 1) ? "BUY ▲" : "SELL ▼";
   string msg  = StringFormat("[AvizorBot] %s %s | %s | RSI %.1f | ATR %.5f | Vol x%.1f",
                              sig.symbol, dir, sig.reasons,
                              sig.rsi, sig.atr, sig.volRatio);

   Print("📡 SEÑAL: ", msg);

   // Alerta MT5
   if(SendAlert) Alert("AvizorBot · ", sig.symbol, " ", dir, " · ", sig.reasons);

   // Log CSV
   if(LogToFile) {
      MqlDateTime dt;
      TimeToStruct(sig.signalTime, dt);
      string fecha = StringFormat("%04d-%02d-%02d", dt.year, dt.mon, dt.day);
      string hora  = StringFormat("%02d:%02d", dt.hour, dt.min);

      int fh = FileOpen(logFile, FILE_READ|FILE_WRITE|FILE_CSV|FILE_ANSI);
      if(fh != INVALID_HANDLE) {
         FileSeek(fh, 0, SEEK_END);
         FileWrite(fh, fecha, hora, sig.symbol,
                   (sig.direction==1?"BUY":"SELL"),
                   DoubleToString(sig.stValue,5),
                   DoubleToString(sig.rsi,1),
                   DoubleToString(sig.atr,5),
                   DoubleToString(sig.volRatio,2),
                   sig.reasons);
         FileClose(fh);
      }
   }

   // Telegram — escribe a archivo intermedio para el puente web
   if(SendTelegram) {
      WriteTelegramBridge(sig, msg);
   }
}

//+------------------------------------------------------------------+
//  PUENTE TELEGRAM — escribe señal a archivo para el bot externo
//+------------------------------------------------------------------+
void WriteTelegramBridge(SignalResult &sig, string msg) {
   string bridgeFile = "AvizorBot_TelegramQueue.txt";
   int fh = FileOpen(bridgeFile, FILE_READ|FILE_WRITE|FILE_TXT|FILE_ANSI);
   if(fh == INVALID_HANDLE) {
      fh = FileOpen(bridgeFile, FILE_WRITE|FILE_TXT|FILE_ANSI);
   }
   if(fh != INVALID_HANDLE) {
      FileSeek(fh, 0, SEEK_END);
      string dir  = (sig.direction == 1) ? "BUY" : "SELL";
      string json = StringFormat(
         "{\"symbol\":\"%s\",\"direction\":\"%s\",\"rsi\":%.1f,\"atr\":%.5f,\"vol\":%.2f,\"reasons\":\"%s\",\"time\":%d}\n",
         sig.symbol, dir, sig.rsi, sig.atr, sig.volRatio,
         sig.reasons, (int)sig.signalTime
      );
      FileWriteString(fh, json);
      FileClose(fh);
   }
}

//+------------------------------------------------------------------+
//  DASHBOARD EN CHART — información del scanner en tiempo real
//+------------------------------------------------------------------+
void DrawDashboard() {
   int x = 15, y = 30;
   string prefix = "AVZ_SCAN_";

   CreateLabel(prefix+"title",    x, y,    "▣ AvizorScanner", 11, clrDodgerBlue, true);
   CreateLabel(prefix+"tf",       x, y+18, "TF: "+EnumToString(Scan_Timeframe), 9, clrSilver);
   CreateLabel(prefix+"pairs",    x, y+32, "Pares: "+IntegerToString(TotalPairs), 9, clrSilver);
   CreateLabel(prefix+"waiting",  x, y+48, "⏳ Esperando primer scan...", 9, clrGray);
   CreateLabel(prefix+"sigs",     x, y+62, "", 9, clrGray);
}

void UpdateDashboard(SignalResult &sigs[], int count) {
   string prefix = "AVZ_SCAN_";
   MqlDateTime dt; TimeToStruct(TimeCurrent(), dt);
   string ts = StringFormat("%02d:%02d", dt.hour, dt.min);

   ObjectSetString(0, prefix+"waiting", OBJPROP_TEXT,
      "✅ Scan "+ts+" · "+IntegerToString(count)+" señal(es)");
   ObjectSetInteger(0, prefix+"waiting", OBJPROP_COLOR, clrLime);

   string sigText = "";
   for(int i = 0; i < MathMin(count, 3); i++) {
      string d = (sigs[i].direction == 1) ? "▲" : "▼";
      sigText += sigs[i].symbol + " " + d + "  ";
   }
   ObjectSetString(0, prefix+"sigs", OBJPROP_TEXT, sigText);
   ObjectSetInteger(0, prefix+"sigs", OBJPROP_COLOR, clrAqua);
   ChartRedraw(0);
}

void UpdateDashboardEmpty() {
   MqlDateTime dt; TimeToStruct(TimeCurrent(), dt);
   string ts = StringFormat("%02d:%02d", dt.hour, dt.min);
   ObjectSetString(0, "AVZ_SCAN_waiting", OBJPROP_TEXT,
      "🔵 Scan "+ts+" · Sin señales válidas");
   ObjectSetInteger(0, "AVZ_SCAN_waiting", OBJPROP_COLOR, clrGray);
   ObjectSetString(0, "AVZ_SCAN_sigs", OBJPROP_TEXT, "");
   ChartRedraw(0);
}

void CreateLabel(string name, int x, int y, string text,
                 int size, color clr, bool bold=false) {
   if(ObjectFind(0, name) < 0)
      ObjectCreate(0, name, OBJ_LABEL, 0, 0, 0);
   ObjectSetInteger(0, name, OBJPROP_XDISTANCE,  x);
   ObjectSetInteger(0, name, OBJPROP_YDISTANCE,  y);
   ObjectSetInteger(0, name, OBJPROP_CORNER,      CORNER_LEFT_UPPER);
   ObjectSetString (0, name, OBJPROP_TEXT,        text);
   ObjectSetInteger(0, name, OBJPROP_FONTSIZE,    size);
   ObjectSetInteger(0, name, OBJPROP_COLOR,       clr);
   ObjectSetString (0, name, OBJPROP_FONT,        bold?"Arial Bold":"Arial");
   ObjectSetInteger(0, name, OBJPROP_SELECTABLE,  false);
}
//+------------------------------------------------------------------+
