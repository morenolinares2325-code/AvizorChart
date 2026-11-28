//+------------------------------------------------------------------+
//|                                                    AvizorBot.mq5 |
//|                                         AvizorChart.dev - H4 EA  |
//|          SuperTrend(14,1.4) + RSI + Volumen + ATR + Upcomers     |
//+------------------------------------------------------------------+
#property copyright "AvizorChart.dev"
#property version   "1.10"
#property strict

#include <Trade\Trade.mqh>
CTrade trade;

//--- PARÁMETROS (sobreescritos por web si se usa bridge JSON)
input group "=== SUPERTREND ==="
input int      ST_Period       = 14;
input double   ST_Multiplier   = 1.4;

input group "=== RSI ==="
input int      RSI_Period      = 14;
input double   RSI_Oversold    = 35.0;
input double   RSI_Overbought  = 65.0;

input group "=== VOLUMEN Y ATR ==="
input int      Vol_MAPeriod    = 20;
input double   Vol_MinRatio    = 1.0;
input int      ATR_Period      = 14;
input double   ATR_MinPoints   = 50.0;

input group "=== GESTIÓN DE RIESGO ==="
input double   Risk_Percent    = 1.0;
input double   SL_ATR_Multi    = 1.5;
input bool     UseTrailingStop = true;
input double   Trail_ATR_Multi = 1.0;

input group "=== REGLAS UPCOMERS ==="
input double   MaxDailyLoss    = 3.0;
input double   MaxDailyGain    = 3.0;
input int      MinTradeSeconds = 120;

input group "=== CONFIGURACIÓN ==="
input ENUM_TIMEFRAMES Timeframe = PERIOD_H4;
input bool     EnableLogs      = true;

//--- COLORES Y TAMAÑOS VISUALES
#define CLR_SL_LINE      clrRed           // Línea SL roja
#define CLR_TP_LINE      clrLime          // Línea TP verde
#define CLR_ENTRY_BUY    clrDodgerBlue    // Flecha entrada BUY (azul brillante)
#define CLR_ENTRY_SELL   clrOrangeRed     // Flecha entrada SELL
#define CLR_EXIT_DOT     clrDeepSkyBlue   // Punto azul salida
#define ARROW_SIZE       2
#define LINE_WIDTH        2

//--- GLOBALES
double   g_dailyStartBalance = 0;
bool     g_dailyLimitReached = false;
int      g_rsiHandle, g_atrHandle;
ulong    g_activeTicket = 0;

//+------------------------------------------------------------------+
//| Crear/mover línea horizontal en el gráfico                      |
//+------------------------------------------------------------------+
void DrawLine(string name, double price, color clr, string tooltip)
{
   if(ObjectFind(0, name) < 0)
   {
      ObjectCreate(0, name, OBJ_HLINE, 0, 0, price);
      ObjectSetInteger(0, name, OBJPROP_COLOR,     clr);
      ObjectSetInteger(0, name, OBJPROP_WIDTH,     LINE_WIDTH);
      ObjectSetInteger(0, name, OBJPROP_STYLE,     STYLE_DASH);
      ObjectSetInteger(0, name, OBJPROP_SELECTABLE, true);  // arrastrable con ratón
      ObjectSetInteger(0, name, OBJPROP_SELECTED,   false);
      ObjectSetString(0,  name, OBJPROP_TOOLTIP,   tooltip);
   }
   else
      ObjectSetDouble(0, name, OBJPROP_PRICE, price);

   ChartRedraw(0);
}

//--- Eliminar objeto del gráfico
void DeleteObj(string name)
{
   if(ObjectFind(0, name) >= 0) ObjectDelete(0, name);
}

//--- Dibujar flecha de entrada
void DrawEntryArrow(string name, datetime t, double price, bool isBuy)
{
   if(ObjectFind(0, name) >= 0) ObjectDelete(0, name);
   ObjectCreate(0, name, OBJ_ARROW, 0, t, price);
   ObjectSetInteger(0, name, OBJPROP_ARROWCODE, isBuy ? 233 : 234); // flecha arriba/abajo
   ObjectSetInteger(0, name, OBJPROP_COLOR,     isBuy ? CLR_ENTRY_BUY : CLR_ENTRY_SELL);
   ObjectSetInteger(0, name, OBJPROP_WIDTH,     ARROW_SIZE);
   ObjectSetString(0,  name, OBJPROP_TOOLTIP,   isBuy ? "AvizorBot ENTRADA BUY" : "AvizorBot ENTRADA SELL");
   ChartRedraw(0);
}

//--- Dibujar punto azul de salida
void DrawExitDot(string name, datetime t, double price)
{
   if(ObjectFind(0, name) >= 0) ObjectDelete(0, name);
   ObjectCreate(0, name, OBJ_ARROW, 0, t, price);
   ObjectSetInteger(0, name, OBJPROP_ARROWCODE, 159);  // círculo/punto
   ObjectSetInteger(0, name, OBJPROP_COLOR,     CLR_EXIT_DOT);
   ObjectSetInteger(0, name, OBJPROP_WIDTH,     ARROW_SIZE);
   ObjectSetString(0,  name, OBJPROP_TOOLTIP,   "AvizorBot SALIDA");
   ChartRedraw(0);
}

//--- Limpiar objetos visuales de la operación activa
void ClearTradeVisuals()
{
   DeleteObj("AVZ_SL");
   DeleteObj("AVZ_TP");
}

//+------------------------------------------------------------------+
//| SuperTrend interno                                               |
//+------------------------------------------------------------------+
struct STResult { double value; int direction; };

STResult CalcSuperTrend(int shift)
{
   STResult res; res.value = 0; res.direction = 0;
   int bars = 60;
   double hi[], lo[], cl[], atr_st[];
   ArraySetAsSeries(hi, true); ArraySetAsSeries(lo, true);
   ArraySetAsSeries(cl, true); ArraySetAsSeries(atr_st, true);

   if(CopyHigh(_Symbol,  Timeframe, 0, bars, hi)    < bars) return res;
   if(CopyLow(_Symbol,   Timeframe, 0, bars, lo)    < bars) return res;
   if(CopyClose(_Symbol, Timeframe, 0, bars, cl)    < bars) return res;

   int atrH = iATR(_Symbol, Timeframe, ST_Period);
   if(CopyBuffer(atrH, 0, 0, bars, atr_st) < bars) { IndicatorRelease(atrH); return res; }
   IndicatorRelease(atrH);

   double upper[], lower[], st[];
   ArrayResize(upper, bars); ArrayResize(lower, bars); ArrayResize(st, bars);

   for(int i = bars-1; i >= 0; i--)
   {
      double hl2  = (hi[i] + lo[i]) / 2.0;
      double band = ST_Multiplier * atr_st[i];
      upper[i] = hl2 + band;
      lower[i] = hl2 - band;

      if(i < bars-1)
      {
         lower[i] = (lower[i] > lower[i+1] || cl[i+1] < lower[i+1]) ? lower[i] : lower[i+1];
         upper[i] = (upper[i] < upper[i+1] || cl[i+1] > upper[i+1]) ? upper[i] : upper[i+1];
      }

      if(i == bars-1) { st[i] = upper[i]; continue; }

      bool wasUp = (st[i+1] == lower[i+1]);
      if(wasUp)
         st[i] = (cl[i] < lower[i]) ? upper[i] : lower[i];
      else
         st[i] = (cl[i] > upper[i]) ? lower[i] : upper[i];
   }

   res.value     = st[shift];
   res.direction = (cl[shift] > st[shift]) ? 1 : -1;
   return res;
}

//+------------------------------------------------------------------+
//| Reglas Upcomers                                                  |
//+------------------------------------------------------------------+
bool CheckUpcomerRules()
{
   double equity  = AccountInfoDouble(ACCOUNT_EQUITY);
   double pct     = ((equity - g_dailyStartBalance) / g_dailyStartBalance) * 100.0;

   if(pct <= -MaxDailyLoss)
   {
      if(EnableLogs) Print("AvizorBot: LÍMITE PÉRDIDA DIARIA ", DoubleToString(pct,2), "%");
      g_dailyLimitReached = true;
      CloseAllPositions("límite pérdida diaria");
      return false;
   }
   if(pct >= MaxDailyGain)
   {
      if(EnableLogs) Print("AvizorBot: LÍMITE GANANCIA DIARIA ", DoubleToString(pct,2), "%");
      g_dailyLimitReached = true;
      CloseAllPositions("límite ganancia diaria");
      return false;
   }
   return true;
}

void CloseAllPositions(string reason)
{
   for(int i = PositionsTotal()-1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(PositionSelectByTicket(tk) && PositionGetString(POSITION_SYMBOL) == _Symbol)
      {
         double closePrice = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY)
                           ? SymbolInfoDouble(_Symbol, SYMBOL_BID)
                           : SymbolInfoDouble(_Symbol, SYMBOL_ASK);
         DrawExitDot("AVZ_EXIT_" + IntegerToString((int)tk),
                     TimeCurrent(), closePrice);
         trade.PositionClose(tk);
         ClearTradeVisuals();
      }
   }
   if(EnableLogs) Print("AvizorBot: Posiciones cerradas - ", reason);
}

//+------------------------------------------------------------------+
//| Tamaño de lote                                                   |
//+------------------------------------------------------------------+
double CalcLotSize(double slPoints)
{
   if(slPoints <= 0) return SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double balance   = AccountInfoDouble(ACCOUNT_BALANCE);
   double risk      = balance * (Risk_Percent / 100.0);
   double tickVal   = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double tickSz    = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   double pointVal  = tickVal * (_Point / tickSz);
   double lots      = risk / (slPoints * pointVal);
   lots = MathMax(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN), lots);
   lots = MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), lots);
   return NormalizeDouble(lots, 2);
}

//+------------------------------------------------------------------+
//| Trailing stop + actualizar líneas en gráfico                    |
//+------------------------------------------------------------------+
void ManageTrailingStop()
{
   if(!UseTrailingStop) return;
   double atr_val[]; ArraySetAsSeries(atr_val, true);
   if(CopyBuffer(g_atrHandle, 0, 0, 2, atr_val) < 2) return;
   double dist = atr_val[0] * Trail_ATR_Multi;

   for(int i = PositionsTotal()-1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(!PositionSelectByTicket(tk)) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;

      double curSL = PositionGetDouble(POSITION_SL);
      double curTP = PositionGetDouble(POSITION_TP);

      if(PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY)
      {
         double bid   = SymbolInfoDouble(_Symbol, SYMBOL_BID);
         double newSL = NormalizeDouble(bid - dist, _Digits);
         if(newSL > curSL + _Point)
         {
            trade.PositionModify(tk, newSL, curTP);
            DrawLine("AVZ_SL", newSL, CLR_SL_LINE, "STOP LOSS - arrastra para mover");
         }
      }
      else
      {
         double ask   = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
         double newSL = NormalizeDouble(ask + dist, _Digits);
         if(newSL < curSL - _Point || curSL == 0)
         {
            trade.PositionModify(tk, newSL, curTP);
            DrawLine("AVZ_SL", newSL, CLR_SL_LINE, "STOP LOSS - arrastra para mover");
         }
      }
   }
}

//+------------------------------------------------------------------+
//| ChartEvent: detectar arrastre de líneas SL/TP con el ratón      |
//+------------------------------------------------------------------+
void OnChartEvent(const int id, const long &lparam,
                  const double &dparam, const string &sparam)
{
   if(id != CHARTEVENT_OBJECT_DRAG) return;
   if(sparam != "AVZ_SL" && sparam != "AVZ_TP") return;

   if(PositionsTotal() == 0) return;

   for(int i = PositionsTotal()-1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(!PositionSelectByTicket(tk)) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;

      // Verificar tiempo mínimo antes de modificar
      datetime openTime = (datetime)PositionGetInteger(POSITION_TIME);
      if((TimeCurrent() - openTime) < MinTradeSeconds)
      {
         Print("AvizorBot: Tiempo mínimo no cumplido aún (", MinTradeSeconds, "s)");
         // Restaurar línea a valor actual
         if(sparam == "AVZ_SL")
            ObjectSetDouble(0, "AVZ_SL", OBJPROP_PRICE, PositionGetDouble(POSITION_SL));
         if(sparam == "AVZ_TP")
            ObjectSetDouble(0, "AVZ_TP", OBJPROP_PRICE, PositionGetDouble(POSITION_TP));
         ChartRedraw(0);
         return;
      }

      double newPrice = ObjectGetDouble(0, sparam, OBJPROP_PRICE);
      double curSL    = PositionGetDouble(POSITION_SL);
      double curTP    = PositionGetDouble(POSITION_TP);

      if(sparam == "AVZ_SL")
         trade.PositionModify(tk, NormalizeDouble(newPrice, _Digits), curTP);
      else if(sparam == "AVZ_TP")
         trade.PositionModify(tk, curSL, NormalizeDouble(newPrice, _Digits));

      if(EnableLogs)
         Print("AvizorBot: ", sparam, " ajustado manualmente a ", DoubleToString(newPrice, _Digits));
   }
}

//+------------------------------------------------------------------+
//| Init                                                             |
//+------------------------------------------------------------------+
int OnInit()
{
   g_rsiHandle = iRSI(_Symbol, Timeframe, RSI_Period, PRICE_CLOSE);
   g_atrHandle = iATR(_Symbol, Timeframe, ATR_Period);
   if(g_rsiHandle == INVALID_HANDLE || g_atrHandle == INVALID_HANDLE)
   { Print("AvizorBot: Error handles"); return INIT_FAILED; }

   g_dailyStartBalance = AccountInfoDouble(ACCOUNT_BALANCE);
   Print("AvizorBot v1.10 iniciado | Balance: ", g_dailyStartBalance,
         " | Par: ", _Symbol, " | TF: H4");
   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason)
{
   IndicatorRelease(g_rsiHandle);
   IndicatorRelease(g_atrHandle);
   ClearTradeVisuals();
}

//+------------------------------------------------------------------+
//| Main tick                                                        |
//+------------------------------------------------------------------+
void OnTick()
{
   // Reset diario
   static datetime lastDay = 0;
   MqlDateTime dt; TimeToStruct(TimeCurrent(), dt);
   datetime today = StringToTime(StringFormat("%04d.%02d.%02d 00:00", dt.year, dt.mon, dt.day));
   if(today != lastDay)
   {
      lastDay = today;
      g_dailyStartBalance = AccountInfoDouble(ACCOUNT_BALANCE);
      g_dailyLimitReached = false;
      Print("AvizorBot: Nuevo día - Balance: ", g_dailyStartBalance);
   }

   if(!CheckUpcomerRules()) return;
   if(g_dailyLimitReached) return;

   ManageTrailingStop();

   // Solo en cierre de vela H4
   static datetime lastBar = 0;
   datetime currentBar = iTime(_Symbol, Timeframe, 0);
   if(currentBar == lastBar) return;
   lastBar = currentBar;

   // Una sola operación por símbolo
   for(int i = 0; i < PositionsTotal(); i++)
      if(PositionGetSymbol(i) == _Symbol) return;

   // Cargar indicadores
   double rsi_val[], atr_val[];
   ArraySetAsSeries(rsi_val, true); ArraySetAsSeries(atr_val, true);
   if(CopyBuffer(g_rsiHandle, 0, 0, 3, rsi_val) < 3) return;
   if(CopyBuffer(g_atrHandle, 0, 0, 3, atr_val) < 3) return;

   // Volumen
   long vol_tick[]; ArraySetAsSeries(vol_tick, true);
   if(CopyTickVolume(_Symbol, Timeframe, 0, Vol_MAPeriod+2, vol_tick) < Vol_MAPeriod+2) return;
   double volSum = 0;
   for(int i = 1; i <= Vol_MAPeriod; i++) volSum += (double)vol_tick[i];
   double volAvg = volSum / Vol_MAPeriod;
   double volNow = (double)vol_tick[1];

   // ATR mínimo
   double atrPips = atr_val[1] / _Point;
   if(atrPips < ATR_MinPoints) return;

   // SuperTrend
   STResult stNow  = CalcSuperTrend(1);
   STResult stPrev = CalcSuperTrend(2);
   if(stNow.direction == 0) return;

   bool stBuy  = (stNow.direction == 1  && stPrev.direction == -1);
   bool stSell = (stNow.direction == -1 && stPrev.direction == 1);

   double rsiNow  = rsi_val[1];
   double rsiPrev = rsi_val[2];
   bool rsiBuyOk  = (rsiNow > RSI_Oversold  && rsiNow < 60.0 && rsiNow > rsiPrev);
   bool rsiSellOk = (rsiNow < RSI_Overbought && rsiNow > 40.0 && rsiNow < rsiPrev);
   bool volOk     = (volAvg > 0 && (volNow / volAvg) >= Vol_MinRatio);

   // ===== BUY =====
   if(stBuy && rsiBuyOk && volOk)
   {
      double ask    = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
      double slDist = atr_val[1] * SL_ATR_Multi;
      double sl     = NormalizeDouble(ask - slDist, _Digits);
      double tp     = NormalizeDouble(ask + slDist * 2.0, _Digits);
      double lots   = CalcLotSize(slDist / _Point);

      if(trade.Buy(lots, _Symbol, ask, sl, tp, "AvizorBot BUY"))
      {
         datetime entryTime = iTime(_Symbol, Timeframe, 1);
         DrawEntryArrow("AVZ_ENTRY_" + IntegerToString((int)TimeCurrent()), entryTime, sl - slDist*0.3, true);
         DrawLine("AVZ_SL", sl, CLR_SL_LINE, "STOP LOSS - arrastra para mover");
         DrawLine("AVZ_TP", tp, CLR_TP_LINE, "TAKE PROFIT - arrastra para mover");
         if(EnableLogs)
            Print("AvizorBot BUY | Ask:", ask, " SL:", sl, " TP:", tp,
                  " | RSI:", DoubleToString(rsiNow,1), " | Lots:", lots);
      }
   }

   // ===== SELL =====
   if(stSell && rsiSellOk && volOk)
   {
      double bid    = SymbolInfoDouble(_Symbol, SYMBOL_BID);
      double slDist = atr_val[1] * SL_ATR_Multi;
      double sl     = NormalizeDouble(bid + slDist, _Digits);
      double tp     = NormalizeDouble(bid - slDist * 2.0, _Digits);
      double lots   = CalcLotSize(slDist / _Point);

      if(trade.Sell(lots, _Symbol, bid, sl, tp, "AvizorBot SELL"))
      {
         datetime entryTime = iTime(_Symbol, Timeframe, 1);
         DrawEntryArrow("AVZ_ENTRY_" + IntegerToString((int)TimeCurrent()), entryTime, sl + slDist*0.3, false);
         DrawLine("AVZ_SL", sl, CLR_SL_LINE, "STOP LOSS - arrastra para mover");
         DrawLine("AVZ_TP", tp, CLR_TP_LINE, "TAKE PROFIT - arrastra para mover");
         if(EnableLogs)
            Print("AvizorBot SELL | Bid:", bid, " SL:", sl, " TP:", tp,
                  " | RSI:", DoubleToString(rsiNow,1), " | Lots:", lots);
      }
   }
}

//+------------------------------------------------------------------+
//| Trade event: dibujar punto de salida al cerrar                  |
//+------------------------------------------------------------------+
void OnTradeTransaction(const MqlTradeTransaction &trans,
                        const MqlTradeRequest     &request,
                        const MqlTradeResult      &result)
{
   if(trans.type == TRADE_TRANSACTION_DEAL_ADD)
   {
      if(HistoryDealSelect(trans.deal))
      {
         long entry = HistoryDealGetInteger(trans.deal, DEAL_ENTRY);
         if(entry == DEAL_ENTRY_OUT || entry == DEAL_ENTRY_INOUT)
         {
            double closePrice = HistoryDealGetDouble(trans.deal, DEAL_PRICE);
            DrawExitDot("AVZ_EXIT_" + IntegerToString((int)trans.deal),
                        (datetime)HistoryDealGetInteger(trans.deal, DEAL_TIME),
                        closePrice);
            ClearTradeVisuals();
            if(EnableLogs) Print("AvizorBot: Operación cerrada a ", closePrice);
         }
      }
   }
}
//+------------------------------------------------------------------+
