//+------------------------------------------------------------------+
//|   AvizorBridge_EA.mq5                                            |
//|   Asesor Experto - Ejecutor Mecánico para AvizorChart Pro        |
//|                                                                   |
//|   IMPORTANTE: Este EA no toma decisiones.                        |
//|   La Mesa de Analistas ya decidió todo (entry, SL, TP, lotes).  |
//|   Este EA solo recoge la orden del backend y la ejecuta en MT5.  |
//|                                                                   |
//|   Flujo:                                                         |
//|   1. heartbeat() cada N segundos -> envía cuenta + posiciones    |
//|   2. pollPending() -> recoge órdenes pendientes del backend       |
//|   3. executeOrder() -> ejecuta mecánicamente en MT5              |
//|   4. confirm() -> confirma al backend ticket + precio ejecutado  |
//+------------------------------------------------------------------+
#property copyright "AvizorChart Pro"
#property version   "1.00"
#property strict

#include <Trade\Trade.mqh>

//-- Parámetros del EA -------------------------------------------------
input string BackendURL     = "http://127.0.0.1:8000"; // URL del backend FastAPI
input int    HeartbeatSecs  = 10;    // Frecuencia heartbeat (segundos)
input int    PollSecs       = 5;     // Frecuencia poll de órdenes (segundos)
input int    Magic          = 20250101;
input int    RequestTimeout = 5000;  // ms timeout HTTP

//-- Variables globales ------------------------------------------------
CTrade   trade;
datetime lastHeartbeat = 0;
datetime lastPoll      = 0;

//-- Inicialización ----------------------------------------------------
int OnInit()
{
   trade.SetExpertMagicNumber(Magic);
   trade.SetDeviationInPoints(10);
   trade.SetTypeFilling(ORDER_FILLING_IOC);

   Print("[AvizorBridge] EA iniciado. Backend: ", BackendURL);
   Print("[AvizorBridge] MODO: Ejecutor mecánico puro. La Mesa decide todo.");

   // Timer propio — no depende de ticks del mercado
   EventSetTimer(HeartbeatSecs);

   SendHeartbeat();
   return INIT_SUCCEEDED;
}

//-- Timer independiente del mercado -----------------------------------
void OnTimer()
{
   datetime now = TimeCurrent();
   if(now - lastHeartbeat >= HeartbeatSecs)
   {
      SendHeartbeat();
      lastHeartbeat = now;
   }
   if(now - lastPoll >= PollSecs)
   {
      PollAndExecute();
      lastPoll = now;
   }
}

void OnDeinit(const int reason)
{
   EventKillTimer();
   Print("[AvizorBridge] EA detenido. Razón: ", reason);
}

//-- Bucle principal ---------------------------------------------------
void OnTick()
{
   datetime now = TimeCurrent();

   if(now - lastHeartbeat >= HeartbeatSecs)
   {
      SendHeartbeat();
      lastHeartbeat = now;
   }

   if(now - lastPoll >= PollSecs)
   {
      PollAndExecute();
      lastPoll = now;
   }
}

//=====================================================================
//  HEARTBEAT — envía estado de cuenta + posiciones abiertas
//=====================================================================
void SendHeartbeat()
{
   string accountNo  = IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN));
   double balance    = AccountInfoDouble(ACCOUNT_BALANCE);
   double equity     = AccountInfoDouble(ACCOUNT_EQUITY);
   double margin     = AccountInfoDouble(ACCOUNT_MARGIN);
   double freeMargin = AccountInfoDouble(ACCOUNT_FREEMARGIN);

   string posArr = "[";
   int total = PositionsTotal();
   for(int i = 0; i < total; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      string sym    = PositionGetString(POSITION_SYMBOL);
      int    ptype  = (int)PositionGetInteger(POSITION_TYPE);
      double vol    = PositionGetDouble(POSITION_VOLUME);
      double openPr = PositionGetDouble(POSITION_PRICE_OPEN);
      double sl     = PositionGetDouble(POSITION_SL);
      double sltp   = PositionGetDouble(POSITION_TP);
      double profit = PositionGetDouble(POSITION_PROFIT);
      double swap   = PositionGetDouble(POSITION_SWAP);
      long   mag    = PositionGetInteger(POSITION_MAGIC);
      string cmt    = PositionGetString(POSITION_COMMENT);
      long   opTime = PositionGetInteger(POSITION_TIME);

      if(i > 0) posArr += ",";
      posArr += "{"
         + "\"ticket\":" + IntegerToString(ticket)
         + ",\"symbol\":\"" + sym + "\""
         + ",\"type\":\"" + (ptype == POSITION_TYPE_BUY ? "BUY" : "SELL") + "\""
         + ",\"volume\":" + DblStr(vol, 2)
         + ",\"open_price\":" + DblStr(openPr, 5)
         + ",\"sl\":" + DblStr(sl, 5)
         + ",\"tp\":" + DblStr(sltp, 5)
         + ",\"profit\":" + DblStr(profit, 2)
         + ",\"swap\":" + DblStr(swap, 2)
         + ",\"magic\":" + IntegerToString(mag)
         + ",\"comment\":\"" + cmt + "\""
         + ",\"open_time\":\"" + TimeToString(opTime, TIME_DATE|TIME_SECONDS) + "\""
         + "}";
   }
   posArr += "]";

   string body = "{\"account_no\":\"" + accountNo + "\","
              + "\"balance\":" + DblStr(balance) + ","
              + "\"equity\":" + DblStr(equity) + ","
              + "\"margin\":" + DblStr(margin) + ","
              + "\"free_margin\":" + DblStr(freeMargin) + ","
              + "\"positions\":" + posArr + "}";

   PostJSON("/api/mt5/heartbeat", body);
}

//=====================================================================
//  POLL + EXECUTE — recoge órdenes del backend y las ejecuta
//=====================================================================
void PollAndExecute()
{
   string resp = GetJSON("/api/mt5/pending");
   if(resp == "") return;

   int ordersStart = StringFind(resp, "\"orders\":[");
   if(ordersStart < 0) return;
   ordersStart += 10;

   int ordersEnd = StringFind(resp, "]", ordersStart);
   if(ordersEnd < 0) return;

   string ordersJson = StringSubstr(resp, ordersStart, ordersEnd - ordersStart);
   if(StringLen(ordersJson) < 2) return;

   int pos = 0;
   while(pos < StringLen(ordersJson))
   {
      int start = StringFind(ordersJson, "{", pos);
      if(start < 0) break;
      int end = FindObjectEnd(ordersJson, start);
      if(end < 0) break;
      string orderJson = StringSubstr(ordersJson, start, end - start + 1);
      ProcessOrder(orderJson);
      pos = end + 1;
   }
}

//-- Procesar una orden individual ------------------------------------
void ProcessOrder(string json)
{
   string signalId = ExtractString(json, "id");
   string tipo     = ExtractString(json, "tipo");
   string ticker   = ExtractString(json, "ticker");
   string dir      = ExtractString(json, "direction");
   double entry    = ExtractDouble(json, "entry_price");
   double sl       = ExtractDouble(json, "stop_loss");
   double tp       = ExtractDouble(json, "take_profit");
   double lots     = ExtractDouble(json, "lot_size");
   int    mag      = (int)ExtractDouble(json, "magic");
   string comment  = ExtractString(json, "rationale");

   if(signalId == "" || ticker == "") return;
   if(mag  == 0) mag  = Magic;
   if(lots <= 0) lots = 0.01;
   if(StringLen(comment) > 31) comment = StringSubstr(comment, 0, 31);
   if(comment == "") comment = "AvizorChart";

   Print(StringFormat("[AvizorBridge] Señal %s tipo=%s %s %s lots=%.2f",
         signalId, tipo, ticker, dir, lots));

   trade.SetExpertMagicNumber(mag);

   int    execTicket = 0;
   double execPrice  = 0;
   string execError  = "";

   if(tipo == "market" || tipo == "limit" || tipo == "stop")
      ExecuteEntry(ticker, dir, tipo, entry, sl, tp, lots, comment,
                   execTicket, execPrice, execError);
   else if(tipo == "close")
      ExecuteClose(ticker, mag, comment, execTicket, execPrice, execError);
   else if(tipo == "modify")
      ExecuteModify(ticker, mag, sl, tp, execTicket, execPrice, execError);
   else
      execError = "tipo desconocido: " + tipo;

   SendConfirm(signalId, execTicket, execPrice, execError);
}

//-- Ejecutar entrada (market / limit / stop) -------------------------
void ExecuteEntry(string symbol, string dir, string tipo,
                  double price, double sl, double tp, double lots,
                  string comment, int &outTicket, double &outPrice,
                  string &outError)
{
   bool res = false;

   if(tipo == "market")
   {
      if(dir == "buy")  res = trade.Buy(lots, symbol, 0, sl, tp, comment);
      else              res = trade.Sell(lots, symbol, 0, sl, tp, comment);
   }
   else
   {
      ENUM_ORDER_TYPE orderType;
      if(dir == "buy")
         orderType = (tipo == "limit") ? ORDER_TYPE_BUY_LIMIT : ORDER_TYPE_BUY_STOP;
      else
         orderType = (tipo == "limit") ? ORDER_TYPE_SELL_LIMIT : ORDER_TYPE_SELL_STOP;

      res = trade.OrderOpen(symbol, orderType, lots, 0, price, sl, tp,
                            ORDER_TIME_GTC, 0, comment);
   }

   if(res)
   {
      outTicket = (int)trade.ResultOrder();
      outPrice  = trade.ResultPrice();
      Print("[AvizorBridge] Entrada OK. Ticket=", outTicket, " Precio=", outPrice);
   }
   else
   {
      outError = StringFormat("Error %d: %s",
                              trade.ResultRetcode(),
                              trade.ResultRetcodeDescription());
      Print("[AvizorBridge] FALLO entrada: ", outError);
   }
}

//-- Cerrar posición abierta ------------------------------------------
void ExecuteClose(string symbol, int magic, string comment,
                  int &outTicket, double &outPrice, string &outError)
{
   int total = PositionsTotal();
   for(int i = total - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != symbol) continue;
      if(magic > 0 && PositionGetInteger(POSITION_MAGIC) != magic) continue;

      bool res = trade.PositionClose(ticket, 10);
      if(res)
      {
         outTicket = (int)ticket;
         outPrice  = trade.ResultPrice();
         Print("[AvizorBridge] Cierre OK. Ticket=", ticket, " Precio=", outPrice);
      }
      else
      {
         outError = StringFormat("Error cierre %d: %s",
                                 trade.ResultRetcode(),
                                 trade.ResultRetcodeDescription());
         Print("[AvizorBridge] FALLO cierre: ", outError);
      }
      return;
   }
   outError = "No se encontro posicion abierta en " + symbol;
   Print("[AvizorBridge] FALLO cierre: ", outError);
}

//-- Modificar SL/TP de posición abierta ------------------------------
void ExecuteModify(string symbol, int magic, double sl, double tp,
                   int &outTicket, double &outPrice, string &outError)
{
   int total = PositionsTotal();
   for(int i = 0; i < total; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != symbol) continue;
      if(magic > 0 && PositionGetInteger(POSITION_MAGIC) != magic) continue;

      bool res = trade.PositionModify(ticket, sl, tp);
      if(res)
      {
         outTicket = (int)ticket;
         outPrice  = PositionGetDouble(POSITION_PRICE_OPEN);
         Print("[AvizorBridge] Modificacion OK. Ticket=", ticket);
      }
      else
      {
         outError = StringFormat("Error modificacion %d: %s",
                                 trade.ResultRetcode(),
                                 trade.ResultRetcodeDescription());
         Print("[AvizorBridge] FALLO modificacion: ", outError);
      }
      return;
   }
   outError = "No se encontro posicion abierta en " + symbol;
}

//-- Confirmar ejecución al backend -----------------------------------
void SendConfirm(string signalId, int ticket, double price, string error)
{
   string errorJson = (error == "") ? "null" : ("\"" + error + "\"");
   string body = StringFormat(
      "{\"signal_id\":\"%s\",\"ticket\":%d,\"executed_price\":%.5f,\"error\":%s}",
      signalId, ticket, price, errorJson
   );
   PostJSON("/api/mt5/confirm", body);
}

//=====================================================================
//  HTTP helpers
//=====================================================================
string GetJSON(string path)
{
   string url = BackendURL + path;
   char   data[], result[];
   string headers = "Content-Type: application/json\r\n";
   string resHeaders;

   int res = WebRequest("GET", url, headers, RequestTimeout, data, result, resHeaders);
   if(res == -1) { Print("[AvizorBridge] ERROR WebRequest GET ", path, " cod=", GetLastError()); return ""; }
   if(res >= 400) { Print("[AvizorBridge] GET ", path, " HTTP=", res, " resp=", CharArrayToString(result)); return ""; }
   if(res < 0 || res >= 400)
   {
      if(res > 0)
         Print("[AvizorBridge] GET ", path, " HTTP=", res);
      return "";
   }
   return CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);
}

void PostJSON(string path, string json)
{
   string url = BackendURL + path;
   string headers = "Content-Type: application/json\r\n";
   char   data[], result[];
   string resHeaders;

   StringToCharArray(json, data, 0, WHOLE_ARRAY, CP_UTF8);
   ArrayResize(data, ArraySize(data) - 1);

   int res = WebRequest("POST", url, headers, RequestTimeout, data, result, resHeaders);
   if(res == -1) { Print("[AvizorBridge] ERROR WebRequest POST ", path, " cod=", GetLastError()); return; }
   if(res >= 400) {
      string respStr = CharArrayToString(result);
      Print("[AvizorBridge] POST ", path, " HTTP=", res, " resp=", respStr);
      Print("[AvizorBridge] body enviado=", json);
   }
}

//=====================================================================
//  Helper: formatear double con punto decimal (evita locale español)
//=====================================================================
string DblStr(double v, int digits=2)
{
   string s = DoubleToString(v, digits);
   StringReplace(s, ",", ".");
   return s;
}

//=====================================================================
//  Parsers JSON mínimos (sin librerías externas)
//=====================================================================
string ExtractString(string json, string key)
{
   string search = "\"" + key + "\":\"";
   int start = StringFind(json, search);
   if(start < 0) return "";
   start += StringLen(search);
   int end = StringFind(json, "\"", start);
   if(end < 0) return "";
   return StringSubstr(json, start, end - start);
}

double ExtractDouble(string json, string key)
{
   string search = "\"" + key + "\":";
   int start = StringFind(json, search);
   if(start < 0) return 0;
   start += StringLen(search);

   while(start < StringLen(json) && StringGetCharacter(json, start) == ' ')
      start++;

   if(StringSubstr(json, start, 4) == "null") return 0;

   string numStr = "";
   for(int i = start; i < StringLen(json); i++)
   {
      ushort c = StringGetCharacter(json, i);
      if(c == ',' || c == '}' || c == ']') break;
      numStr += CharToString((uchar)c);
   }
   return StringToDouble(numStr);
}

int FindObjectEnd(string s, int openBrace)
{
   int  depth    = 0;
   bool inString = false;
   for(int i = openBrace; i < StringLen(s); i++)
   {
      ushort c = StringGetCharacter(s, i);
      if(c == '"' && (i == 0 || StringGetCharacter(s, i-1) != '\\'))
         inString = !inString;
      if(!inString)
      {
         if(c == '{') depth++;
         else if(c == '}')
         {
            depth--;
            if(depth == 0) return i;
         }
      }
   }
   return -1;
}

//+------------------------------------------------------------------+
