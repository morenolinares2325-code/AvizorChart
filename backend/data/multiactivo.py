"""
Catálogo de activos no-acciones: divisas, cripto, índices y materias primas.

Por qué existe
--------------
La pestaña "Multiactivo" del screener funcionaba con datos inventados: el
precio, el RSI y todo lo demás se generaban aplicando un hash al nombre del
ticker, así que "EURUSD" mostraba siempre los mismos números porque salían de
sus letras. Además los símbolos no eran válidos para el proveedor de datos
("EURUSD" en vez de "EURUSD=X", "DAX" en vez de "^GDAXI").

Aquí están los símbolos reales. Estos activos pasan por el mismo pipeline que
las acciones (almacén histórico → indicadores → screener), así que a partir de
ahora muestran datos de mercado de verdad.

Temporalidades
--------------
Las acciones USA cotizan 6,5 h al día, así que por debajo del día solo tiene
sentido el 4H. Estos mercados son de 24 horas (cripto 24/7, divisas 24/5), así
que aquí el 6H y el 12H sí son velas reales y distintas entre sí.
"""

from __future__ import annotations

# clase: forex | crypto | index | commodity
# El "ticker" es el símbolo real del proveedor; "nombre" es lo que ve el usuario.

FOREX: list[tuple[str, str]] = [
    ("EURUSD=X", "Euro / Dólar"),
    ("GBPUSD=X", "Libra / Dólar"),
    ("USDJPY=X", "Dólar / Yen"),
    ("AUDUSD=X", "Dólar australiano / Dólar"),
    ("USDCAD=X", "Dólar / Dólar canadiense"),
    ("USDCHF=X", "Dólar / Franco suizo"),
    ("NZDUSD=X", "Dólar neozelandés / Dólar"),
    ("EURGBP=X", "Euro / Libra"),
    ("EURJPY=X", "Euro / Yen"),
    ("EURAUD=X", "Euro / Dólar australiano"),
    ("EURCAD=X", "Euro / Dólar canadiense"),
    ("EURCHF=X", "Euro / Franco suizo"),
    ("EURNZD=X", "Euro / Dólar neozelandés"),
    ("GBPJPY=X", "Libra / Yen"),
    ("GBPAUD=X", "Libra / Dólar australiano"),
    ("GBPCAD=X", "Libra / Dólar canadiense"),
    ("GBPCHF=X", "Libra / Franco suizo"),
    ("GBPNZD=X", "Libra / Dólar neozelandés"),
    ("AUDJPY=X", "Dólar australiano / Yen"),
    ("AUDCAD=X", "Dólar australiano / Dólar canadiense"),
    ("AUDCHF=X", "Dólar australiano / Franco suizo"),
    ("AUDNZD=X", "Dólar australiano / Neozelandés"),
    ("CADJPY=X", "Dólar canadiense / Yen"),
    ("CADCHF=X", "Dólar canadiense / Franco suizo"),
    ("CHFJPY=X", "Franco suizo / Yen"),
    ("NZDJPY=X", "Dólar neozelandés / Yen"),
    ("NZDCAD=X", "Dólar neozelandés / Dólar canadiense"),
    ("NZDCHF=X", "Dólar neozelandés / Franco suizo"),
    ("USDMXN=X", "Dólar / Peso mexicano"),
    ("USDSEK=X", "Dólar / Corona sueca"),
    ("USDNOK=X", "Dólar / Corona noruega"),
    ("USDTRY=X", "Dólar / Lira turca"),
    ("USDZAR=X", "Dólar / Rand sudafricano"),
    ("USDPLN=X", "Dólar / Zloty polaco"),
    ("USDSGD=X", "Dólar / Dólar singapurense"),
    ("USDHKD=X", "Dólar / Dólar de Hong Kong"),
    ("USDCNY=X", "Dólar / Yuan"),
    ("USDINR=X", "Dólar / Rupia india"),
    ("USDBRL=X", "Dólar / Real brasileño"),
    ("EURSEK=X", "Euro / Corona sueca"),
    ("EURNOK=X", "Euro / Corona noruega"),
    ("EURPLN=X", "Euro / Zloty polaco"),
    ("EURTRY=X", "Euro / Lira turca"),
    ("GBPSEK=X", "Libra / Corona sueca"),
]

CRYPTO: list[tuple[str, str]] = [
    ("BTC-USD", "Bitcoin"),
    ("ETH-USD", "Ethereum"),
    ("BNB-USD", "BNB"),
    ("SOL-USD", "Solana"),
    ("XRP-USD", "XRP"),
    ("ADA-USD", "Cardano"),
    ("DOGE-USD", "Dogecoin"),
    ("TRX-USD", "TRON"),
    ("AVAX-USD", "Avalanche"),
    ("LINK-USD", "Chainlink"),
    ("DOT-USD", "Polkadot"),
    ("MATIC-USD", "Polygon"),
    ("LTC-USD", "Litecoin"),
    ("BCH-USD", "Bitcoin Cash"),
    ("SHIB-USD", "Shiba Inu"),
    ("UNI-USD", "Uniswap"),
    ("ATOM-USD", "Cosmos"),
    ("XLM-USD", "Stellar"),
    ("ETC-USD", "Ethereum Classic"),
    ("NEAR-USD", "NEAR Protocol"),
    ("APT-USD", "Aptos"),
    ("ARB-USD", "Arbitrum"),
    ("OP-USD", "Optimism"),
    ("FIL-USD", "Filecoin"),
    ("ICP-USD", "Internet Computer"),
    ("HBAR-USD", "Hedera"),
    ("VET-USD", "VeChain"),
    ("INJ-USD", "Injective"),
    ("SUI-USD", "Sui"),
    ("AAVE-USD", "Aave"),
    ("ALGO-USD", "Algorand"),
    ("GRT-USD", "The Graph"),
]

INDICES: list[tuple[str, str]] = [
    ("^GSPC", "S&P 500"),
    ("^NDX", "Nasdaq 100"),
    ("^IXIC", "Nasdaq Composite"),
    ("^DJI", "Dow Jones"),
    ("^RUT", "Russell 2000"),
    ("^VIX", "VIX (volatilidad)"),
    ("^GDAXI", "DAX (Alemania)"),
    ("^FTSE", "FTSE 100 (Reino Unido)"),
    ("^FCHI", "CAC 40 (Francia)"),
    ("^STOXX50E", "Euro Stoxx 50"),
    ("^IBEX", "IBEX 35 (España)"),
    ("^N225", "Nikkei 225 (Japón)"),
    ("^HSI", "Hang Seng (Hong Kong)"),
    ("^AXJO", "ASX 200 (Australia)"),
    ("^BVSP", "Bovespa (Brasil)"),
    ("^GSPTSE", "S&P/TSX (Canadá)"),
    ("^MXX", "IPC (México)"),
    ("^KS11", "KOSPI (Corea)"),
    ("^BSESN", "Sensex (India)"),
    ("^TWII", "Taiwán Weighted"),
]

COMMODITIES: list[tuple[str, str]] = [
    ("GC=F", "Oro"),
    ("SI=F", "Plata"),
    ("PL=F", "Platino"),
    ("PA=F", "Paladio"),
    ("HG=F", "Cobre"),
    ("CL=F", "Petróleo WTI"),
    ("BZ=F", "Petróleo Brent"),
    ("NG=F", "Gas natural"),
    ("RB=F", "Gasolina"),
    ("ZC=F", "Maíz"),
    ("ZW=F", "Trigo"),
    ("ZS=F", "Soja"),
    ("KC=F", "Café"),
    ("SB=F", "Azúcar"),
    ("CC=F", "Cacao"),
    ("CT=F", "Algodón"),
]

_POR_CLASE: dict[str, list[tuple[str, str]]] = {
    "forex": FOREX,
    "crypto": CRYPTO,
    "index": INDICES,
    "commodity": COMMODITIES,
}

# Catálogo plano: {ticker: {"nombre": ..., "clase": ...}}
CATALOGO: dict[str, dict[str, str]] = {
    ticker: {"nombre": nombre, "clase": clase}
    for clase, lista in _POR_CLASE.items()
    for ticker, nombre in lista
}

# Temporalidades propias de los mercados de 24 horas. El 6H y el 12H, que en
# acciones USA no tenían sentido (la sesión dura 6,5 h), aquí sí son velas
# reales y distintas.
TIMEFRAMES_24H: tuple[str, ...] = ("4H", "6H", "12H", "1D", "1S")

# Cripto cotiza 24/7; el resto descansa el fin de semana. Se usa para decidir
# qué se refresca cuando los mercados tradicionales están cerrados.
CLASES_24_7 = {"crypto"}


def get_multiactivo() -> list[str]:
    """Lista plana de símbolos del catálogo multiactivo."""
    return list(CATALOGO.keys())


def es_multiactivo(ticker: str) -> bool:
    return ticker in CATALOGO


def clase_de(ticker: str) -> str | None:
    info = CATALOGO.get(ticker)
    return info["clase"] if info else None


def nombre_de(ticker: str) -> str | None:
    info = CATALOGO.get(ticker)
    return info["nombre"] if info else None


def tickers_24_7() -> list[str]:
    """Símbolos que cotizan también sábados y domingos (cripto)."""
    return [t for t, i in CATALOGO.items() if i["clase"] in CLASES_24_7]
