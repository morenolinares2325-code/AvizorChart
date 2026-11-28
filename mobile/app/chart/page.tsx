'use client'

import { useEffect, useRef, useState, useCallback, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { DEFAULT_CHART_THEME, applyVisualTheme } from '@/components/chart/chartVisualTheme'
import {
  emaSeries, smaSeries, rsiSeries, bollinger, macdSeries,
  supertrendSeries, vwapSeries, type OhlcBar,
  parabolicSar, donchian as donchianFn, stochRsiSeries,
  williamsR as williamsRFn, cciSeries, obvSeries, adxSeries, mfiSeries
} from '@/lib/chartMath'

// ── Types ─────────────────────────────────────────────────────────────────────
type IndicatorId = 'ema20' | 'ema50' | 'ema200' | 'sma20' | 'sma50' | 'sma200' | 'bb' | 'vol' | 'rsi' | 'macd' | 'vwap' | 'supertrend' | 'sar' | 'donchian' | 'stochrsi' | 'wpr' | 'cci' | 'obv' | 'adx' | 'mfi'
type DrawTool = 'none' | 'hline' | 'trendline' | 'rectangle' | 'fibonacci' | 'ray'
type Sheet = 'ind' | 'draw' | 'style' | 'profiles' | null
type ChartType = 'candles' | 'heikin' | 'line' | 'area'

interface Candle { time: number; open: number; high: number; low: number; close: number; volume: number }
interface HLine { id: number; price: number; color: string }
/** Anclado a tiempo (unix s) + precio — persiste al hacer pan/zoom */
interface AnchorDraw { id: number; t1: number; p1: number; t2: number; p2: number; color: string }
type TLine = AnchorDraw
type Rect = AnchorDraw
type Fib = AnchorDraw
interface Profile { id: string; name: string; indicators: IndicatorId[]; themeKey: string; chartType: ChartType }

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Timeframes exactamente como la web
const TIMEFRAMES = [
  { label: '1H',  interval: '1h',  defaultPeriod: '1mo' },
  { label: '3H',  interval: '3h',  defaultPeriod: '3mo' },
  { label: '4H',  interval: '4h',  defaultPeriod: '3mo' },
  { label: '6H',  interval: '6h',  defaultPeriod: '6mo' },
  { label: '12H', interval: '12h', defaultPeriod: '6mo' },
  { label: '1D',  interval: '1d',  defaultPeriod: '1y'  },
  { label: '1S',  interval: '1w',  defaultPeriod: '5y'  },
]

// Períodos válidos por intervalo
const PERIOD_OPTIONS: Record<string, {label:string; period:string}[]> = {
  '1h':  [{label:'1M',period:'1mo'},{label:'3M',period:'3mo'},{label:'6M',period:'6mo'},{label:'1A',period:'1y'},{label:'2A',period:'2y'}],
  '3h':  [{label:'3M',period:'3mo'},{label:'6M',period:'6mo'},{label:'1A',period:'1y'},{label:'2A',period:'2y'},{label:'5A',period:'5y'}],
  '4h':  [{label:'3M',period:'3mo'},{label:'6M',period:'6mo'},{label:'1A',period:'1y'},{label:'2A',period:'2y'},{label:'5A',period:'5y'}],
  '6h':  [{label:'6M',period:'6mo'},{label:'1A',period:'1y'},{label:'2A',period:'2y'},{label:'5A',period:'5y'},{label:'MAX',period:'max'}],
  '12h': [{label:'6M',period:'6mo'},{label:'1A',period:'1y'},{label:'2A',period:'2y'},{label:'5A',period:'5y'},{label:'MAX',period:'max'}],
  '1d':  [{label:'3M',period:'3mo'},{label:'6M',period:'6mo'},{label:'1A',period:'1y'},{label:'5A',period:'5y'},{label:'10A',period:'10y'},{label:'MAX',period:'max'}],
  '1w':  [{label:'2A',period:'2y'},{label:'5A',period:'5y'},{label:'10A',period:'10y'},{label:'MAX',period:'max'}],
}

// Watchlists (mismos que la web)
const WATCHLISTS = [
  { id:'acciones', label:'Acciones',  tickers:['NVDA','AAPL','TSLA','META','AMZN','AMD','MSFT','GOOGL','NFLX','AVGO','JPM','V','BRK-B','LLY','UNH','XOM','WMT','SPY','QQQ'] },
  { id:'indices',  label:'Índices',   tickers:['SPX','NDX','DJI','DAX','IBEX','FTSE','NKY','VIX','STOXX'] },
  { id:'crypto',   label:'Cripto',    tickers:['BTC','ETH','SOL','XRP','BNB','ADA','AVAX','DOGE','LINK','DOT'] },
  { id:'forex',    label:'Forex',     tickers:['EURUSD','GBPUSD','USDJPY','AUDUSD','USDCAD','USDCHF','USDMXN','EURGBP'] },
  { id:'metales',  label:'Metales',   tickers:['GOLD','SILVER','WTI','BRENT','NATGAS','COPPER','PLATINUM'] },
]

const INDICATORS: { id: IndicatorId; label: string; isOsc: boolean }[] = [
  { id: 'ema20',      label: 'EMA 20',         isOsc: false },
  { id: 'ema50',      label: 'EMA 50',         isOsc: false },
  { id: 'ema200',     label: 'EMA 200',        isOsc: false },
  { id: 'sma20',      label: 'SMA 20',         isOsc: false },
  { id: 'sma50',      label: 'SMA 50',         isOsc: false },
  { id: 'sma200',     label: 'SMA 200',        isOsc: false },
  { id: 'bb',         label: 'Bollinger',      isOsc: false },
  { id: 'vwap',       label: 'VWAP',           isOsc: false },
  { id: 'supertrend', label: 'Supertrend',     isOsc: false },
  { id: 'sar',        label: 'Parabolic SAR',  isOsc: false },
  { id: 'donchian',   label: 'Donchian 20',    isOsc: false },
  { id: 'vol',        label: 'Volumen',        isOsc: false },
  { id: 'rsi',        label: 'RSI 14',         isOsc: true  },
  { id: 'macd',       label: 'MACD',           isOsc: true  },
  { id: 'stochrsi',   label: 'Stoch RSI',      isOsc: true  },
  { id: 'wpr',        label: 'Williams %R',    isOsc: true  },
  { id: 'cci',        label: 'CCI 20',         isOsc: true  },
  { id: 'obv',        label: 'OBV',            isOsc: true  },
  { id: 'adx',        label: 'ADX 14',         isOsc: true  },
  { id: 'mfi',        label: 'MFI 14',         isOsc: true  },
]

const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: 'candles', label: 'Velas' },
  { id: 'heikin',  label: 'Heikin' },
  { id: 'line',    label: 'Línea' },
  { id: 'area',    label: 'Área' },
]

// ── Parámetros editables de indicadores ─────────────────────────────────────
type IndParams = Partial<Record<IndicatorId, number[]>>
const DEFAULT_IND_PARAMS: IndParams = {
  ema20: [20], ema50: [50], ema200: [200],
  sma20: [20], sma50: [50], sma200: [200],
  bb: [20, 2], rsi: [14], macd: [12, 26, 9],
  stochrsi: [14], wpr: [14], cci: [20], adx: [14], mfi: [14], donchian: [20],
}
const IND_PARAM_META: Partial<Record<IndicatorId, {label: string; min: number; max: number; step: number}[]>> = {
  ema20:    [{label:'Período', min:2, max:500, step:1}],
  ema50:    [{label:'Período', min:2, max:500, step:1}],
  ema200:   [{label:'Período', min:2, max:500, step:1}],
  sma20:    [{label:'Período', min:2, max:500, step:1}],
  sma50:    [{label:'Período', min:2, max:500, step:1}],
  sma200:   [{label:'Período', min:2, max:500, step:1}],
  bb:       [{label:'Período', min:5, max:200, step:1}, {label:'Desv.', min:0.5, max:5, step:0.5}],
  rsi:      [{label:'Período', min:2, max:100, step:1}],
  macd:     [{label:'Rápido', min:2, max:50, step:1}, {label:'Lento', min:5, max:200, step:1}, {label:'Señal', min:1, max:50, step:1}],
  stochrsi: [{label:'Período', min:2, max:100, step:1}],
  wpr:      [{label:'Período', min:2, max:100, step:1}],
  cci:      [{label:'Período', min:5, max:200, step:1}],
  adx:      [{label:'Período', min:2, max:100, step:1}],
  mfi:      [{label:'Período', min:2, max:100, step:1}],
  donchian: [{label:'Período', min:5, max:200, step:1}],
}

// Temas visuales (paleta exacta de la web)
const THEMES = [
  { key: 'dark',      name: 'Oscuro',      isLight: false, theme: DEFAULT_CHART_THEME },
  { key: 'white',     name: 'Blanco',      isLight: true,  theme: { ...DEFAULT_CHART_THEME,
    bull: '#16a34a', bear: '#dc2626',
    grid: '#d4d4d8', axis: '#2a2a38',
    background: '#ffffff', backgroundTo: '#eef2f7',
    volumeBull: 'rgba(22,163,74,0.18)', volumeBear: 'rgba(220,38,38,0.18)',
    crosshairColor: '#555566',
    ema20: '#2563eb', ema50: '#16a34a', ema200: '#dc2626', neon: 0,
  }},
  { key: 'neon',      name: 'Neon',        isLight: false, theme: { ...DEFAULT_CHART_THEME,
    bull: '#00ff87', bear: '#ef4444', background: '#0a0a0a', backgroundTo: '#0a0a0a',
    grid: '#161616', neon: 0.6, ema20: '#2962ff', ema50: '#00ff87', ema200: '#ef4444',
  }},
  { key: 'minimal',   name: 'Minimal',     isLight: false, theme: { ...DEFAULT_CHART_THEME,
    bull: '#4caf50', bear: '#f44336', background: '#1a1a24', backgroundTo: '#1a1a24',
    grid: '#1c1c1c', axis: '#5a5a5a', neon: 0,
  }},
]

const DRAW_COLORS = ['#00ff87','#ef4444','#f59e0b','#00b4d8','#8b5cf6','#ffffff','#ff6b6b','#ffd93d']

// ── localStorage helpers ──────────────────────────────────────────────────────
const lsGet  = (k: string, d: string) => { try { return localStorage.getItem(k) || d } catch { return d } }
const lsGetJ = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k)||'null') ?? d } catch { return d } }
const lsSet  = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch {} }

// ── Heikin Ashi conversion ────────────────────────────────────────────────────
function toHeikin(candles: Candle[]): Candle[] {
  const out: Candle[] = []
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i]
    const haClose = (c.open + c.high + c.low + c.close) / 4
    const prev = out[i - 1]
    const haOpen = prev ? (prev.open + prev.close) / 2 : (c.open + c.close) / 2
    out.push({ ...c, open: haOpen, close: haClose, high: Math.max(c.high, haOpen, haClose), low: Math.min(c.low, haOpen, haClose) })
  }
  return out
}


// ── fetchCandles ──────────────────────────────────────────────────────────────
function parseCandleRow(c: any): Candle | null {
  const time =
    typeof c.t === 'number'
      ? (c.t > 1e10 ? Math.floor(c.t / 1000) : c.t)
      : typeof c.time === 'number'
        ? (c.time > 1e10 ? Math.floor(c.time / 1000) : c.time)
        : Math.floor(new Date(c.t || c.time || c.date).getTime() / 1000)
  const open = parseFloat(c.o ?? c.open)
  const high = parseFloat(c.h ?? c.high)
  const low = parseFloat(c.l ?? c.low)
  const close = parseFloat(c.c ?? c.close)
  const volume = parseInt(String(c.v ?? c.volume ?? 0), 10) || 0
  if (!time || [open, high, low, close].some((v) => !Number.isFinite(v))) return null
  return { time, open, high, low, close, volume }
}

async function fetchCandles(ticker: string, interval: string, period: string): Promise<Candle[]> {
  const res = await fetch(`${API_URL}/api/market/candles?ticker=${encodeURIComponent(ticker)}&interval=${encodeURIComponent(interval)}&period=${encodeURIComponent(period)}`)
  if (!res.ok) throw new Error('Error cargando datos')
  const data = await res.json()
  if (Array.isArray(data.candles) && data.candles.length > 0) {
    return data.candles.map(parseCandleRow).filter(Boolean).sort((a: Candle, b: Candle) => a.time - b.time) as Candle[]
  }
  if (Array.isArray(data.dates) && Array.isArray(data.values)) {
    const out: Candle[] = []
    for (let i = 0; i < data.dates.length; i += 1) {
      const row = data.values[i] as number[] | undefined
      if (!row || row.length < 4) continue
      const [open, close, low, high] = row
      const time = Math.floor(new Date(String(data.dates[i]).replace(' ', 'T')).getTime() / 1000)
      const vol = Number(data.volumes?.[i] ?? 0)
      if (!time) continue
      out.push({ time, open, close, low, high, volume: Number.isFinite(vol) ? vol : 0 })
    }
    if (out.length > 0) return out
  }
  const raw: any[] = data.data || []
  return raw
    .map((row) => {
      if (Array.isArray(row) && row.length >= 5) {
        const millis = Number(row[0])
        return parseCandleRow({
          time: millis > 1e10 ? Math.floor(millis / 1000) : millis,
          open: row[1],
          high: row[3],
          low: row[2],
          close: row[4],
          volume: row[5],
        })
      }
      return parseCandleRow(row)
    })
    .filter(Boolean)
    .sort((a: Candle, b: Candle) => a.time - b.time) as Candle[]
}

// ── LWChart component (calidad visual web) ────────────────────────────────────
interface LWChartProps {
  candles: Candle[]
  indicators: Set<IndicatorId>
  chartType: ChartType
  themeKey: string
  hLines: HLine[]
  onChartReady: (chart: any) => void
  tLinesRef: React.MutableRefObject<TLine[]>
  rectsRef: React.MutableRefObject<Rect[]>
  fibsRef: React.MutableRefObject<Fib[]>
  drawTool: DrawTool
  drawColor: string
  onTLineAdd: (tl: TLine) => void
  onRectAdd: (r: Rect) => void
  onFibAdd: (f: Fib) => void
  indParams: IndParams
  preserveViewOnGrow?: boolean
}

function timeToUnix(time: unknown): number | null {
  if (time == null) return null
  if (typeof time === 'number') return time
  if (typeof time === 'string') {
    const ms = Date.parse(time)
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null
  }
  if (typeof time === 'object' && 'timestamp' in (time as object)) {
    return Number((time as { timestamp: number }).timestamp)
  }
  return null
}

function LWChart({ candles, indicators, chartType, themeKey, hLines, onChartReady, tLinesRef, rectsRef, fibsRef, drawTool, drawColor, onTLineAdd, onRectAdd, onFibAdd, indParams, preserveViewOnGrow = false }: LWChartProps) {
  const containerRef  = useRef<HTMLDivElement>(null)
  const canvasRef     = useRef<HTMLCanvasElement>(null)
  const chartRef      = useRef<any>(null)
  const mainSeriesRef = useRef<any>(null)
  const overlaysRef   = useRef<Map<string, any>>(new Map())
  const rsiChartRef   = useRef<any>(null)
  const macdChartRef  = useRef<any>(null)
  const hLineRefs     = useRef<any[]>([])
  const drawStart     = useRef<{x:number;y:number}|null>(null)
  const [ready, setReady] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [draftLine, setDraftLine] = useState<{ type: string; t1: number; p1: number; t2: number; p2: number } | null>(null)
  const fitKeyRef = useRef('')

  const themeObj = THEMES.find(t => t.key === themeKey)?.theme ?? DEFAULT_CHART_THEME
  const look = applyVisualTheme(themeObj as any)

  // ── Init chart (same options as web) ────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return
    let cancelled = false

    const init = async () => {
      const LWC = await import('lightweight-charts')
      if (cancelled || !containerRef.current) return

      const chart = LWC.createChart(containerRef.current, {
        autoSize: true,
        layout: {
          background: { type: LWC.ColorType.Solid, color: look.background },
          textColor: look.axis,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          attributionLogo: false,
        },
        grid: {
          vertLines: { color: look.grid, style: LWC.LineStyle.Dashed },
          horzLines: { color: look.grid, style: LWC.LineStyle.Dashed },
        },
        crosshair: {
          vertLine: { color: look.crosshairColor, style: 0 },
          horzLine: { color: look.crosshairColor, style: 0 },
        },
        rightPriceScale: { borderColor: look.grid, scaleMargins: { top: 0.08, bottom: 0.15 } },
        timeScale: { borderColor: look.grid, timeVisible: true, secondsVisible: false, rightOffset: 12 },
      })

      chartRef.current = chart
      onChartReady(chart)

      // resize canvas overlay
      const ro = new ResizeObserver(() => {
        if (canvasRef.current && containerRef.current) {
          canvasRef.current.width  = containerRef.current.clientWidth
          canvasRef.current.height = containerRef.current.clientHeight
        }
      })
      ro.observe(containerRef.current)

      chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
        if (range) {
          ;(window as any).__avizorRange = range
          window.dispatchEvent(new CustomEvent('avizor:syncrange', { detail: range }))
        }
      })

      setReady(true)
      return () => { ro.disconnect(); chart.remove() }
    }

    const p = init()
    return () => { cancelled = true; p.then(fn => fn?.()) }
  }, []) // eslint-disable-line

  useEffect(() => {
    if (!chartRef.current || !ready) return
    const drawing = drawTool !== 'none'
    chartRef.current.applyOptions({
      handleScroll: drawing
        ? { mouseWheel: false, pressedMouseMove: false, horzTouchDrag: false, vertTouchDrag: false }
        : { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
    })
  }, [drawTool, ready])

  const pixelToData = useCallback((px: number, py: number): { t: number; p: number } | null => {
    const chart = chartRef.current
    const series = mainSeriesRef.current
    if (!chart || !series) return null
    const time = chart.timeScale().coordinateToTime(px)
    const price = series.coordinateToPrice(py)
    const t = timeToUnix(time)
    const p = price != null ? Number(price) : NaN
    if (t == null || !Number.isFinite(p)) return null
    return { t, p }
  }, [])

  const dataToPixel = useCallback((t: number, p: number): { x: number; y: number } | null => {
    const chart = chartRef.current
    const series = mainSeriesRef.current
    if (!chart || !series) return null
    const x = chart.timeScale().timeToCoordinate(t as never)
    const y = series.priceToCoordinate(p)
    if (x == null || y == null) return null
    return { x: Number(x), y: Number(y) }
  }, [])

  // ── Update theme live ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!chartRef.current || !ready) return
    chartRef.current.applyOptions({
      layout: { background: { color: look.background }, textColor: look.axis },
      grid: { vertLines: { color: look.grid }, horzLines: { color: look.grid } },
      rightPriceScale: { borderColor: look.grid },
      timeScale: { borderColor: look.grid },
    })
  }, [themeKey, ready]) // eslint-disable-line

  // ── Candles + indicators ────────────────────────────────────────────────────
  useEffect(() => {
    if (!ready || !chartRef.current || candles.length === 0) return
    const chart = chartRef.current
    const LWC_ns = (window as any).__LWC_NS__ // cached namespace from init

    const init = async () => {
      const LWC = await import('lightweight-charts')

      // build display candles
      const displayCandles = chartType === 'heikin' ? toHeikin(candles) : candles

      // Remove old series
      overlaysRef.current.forEach(s => { try { chart.removeSeries(s) } catch {} })
      overlaysRef.current.clear()
      if (mainSeriesRef.current) { try { chart.removeSeries(mainSeriesRef.current) } catch {} }
      hLineRefs.current.forEach(pl => { try { mainSeriesRef.current?.removePriceLine(pl) } catch {} })
      hLineRefs.current = []

      // Main series
      let mainSeries: any
      if (chartType === 'line') {
        mainSeries = chart.addSeries(LWC.LineSeries, { color: look.bull, lineWidth: 2, lastValueVisible: true, priceLineVisible: false })
        mainSeries.setData(displayCandles.map(c => ({ time: c.time, value: c.close })))
      } else if (chartType === 'area') {
        mainSeries = chart.addSeries(LWC.AreaSeries, { lineColor: look.bull, topColor: look.bull + '55', bottomColor: look.background + '00', lineWidth: 2, lastValueVisible: true })
        mainSeries.setData(displayCandles.map(c => ({ time: c.time, value: c.close })))
      } else {
        mainSeries = chart.addSeries(LWC.CandlestickSeries, {
          upColor: look.bull, downColor: look.bear,
          borderUpColor: look.bull, borderDownColor: look.bear,
          wickUpColor: look.bull + 'cc', wickDownColor: look.bear + 'cc',
          borderVisible: true, wickVisible: true,
        })
        mainSeries.setData(displayCandles.map(c => ({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close })))
      }
      mainSeriesRef.current = mainSeries

      // Price lines (hlines)
      hLineRefs.current = hLines.map(hl =>
        mainSeries.createPriceLine({ price: hl.price, color: hl.color, lineWidth: 1, lineStyle: 2, axisLabelVisible: true })
      )

      // OHLC data for math
      const ohlcBars: OhlcBar[] = candles.map(c => [c.open, c.close, c.low, c.high] as OhlcBar)
      const closes = candles.map(c => c.close)
      const times  = candles.map(c => c.time)

      // Volume (franja inferior del panel principal)
      if (indicators.has('vol')) {
        const volSeries = chart.addSeries(LWC.HistogramSeries, {
          priceFormat: { type: 'volume' },
          priceScaleId: 'vol',
        })
        chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } })
        volSeries.setData(candles.map(c => ({ time: c.time, value: c.volume, color: c.close >= c.open ? look.bull + '55' : look.bear + '55' })))
        overlaysRef.current.set('vol', volSeries)
      }

      // Overlay indicators
      const addLine = (key: string, data: (number|null)[], color: string, width: number = 1) => {
        const series = chart.addSeries(LWC.LineSeries, { color, lineWidth: width, lastValueVisible: false, priceLineVisible: false })
        series.setData(data.map((v, i) => v !== null ? { time: times[i], value: v } : null).filter(Boolean))
        overlaysRef.current.set(key, series)
      }

      if (indicators.has('ema20'))  addLine('ema20',  emaSeries(closes, indParams['ema20']?.[0] ?? 20),  look.ema20,  1)
      if (indicators.has('ema50'))  addLine('ema50',  emaSeries(closes, indParams['ema50']?.[0] ?? 50),  look.ema50,  1)
      if (indicators.has('ema200')) addLine('ema200', emaSeries(closes, indParams['ema200']?.[0] ?? 200), look.ema200, 1)
      if (indicators.has('sma20'))  addLine('sma20',  smaSeries(closes, indParams['sma20']?.[0] ?? 20),  '#a0c4ff', 1)
      if (indicators.has('sma50'))  addLine('sma50',  smaSeries(closes, indParams['sma50']?.[0] ?? 50),  '#ffd6a5', 1)
      if (indicators.has('sma200')) addLine('sma200', smaSeries(closes, indParams['sma200']?.[0] ?? 200), '#ffadad', 1)
      if (indicators.has('vwap'))   addLine('vwap',   vwapSeries(ohlcBars, candles.map(c=>c.volume)), '#c0c0c0', 1)

      // Parabolic SAR (dots)
      if (indicators.has('sar')) {
        const sarData = parabolicSar(ohlcBars)
        const sarSeries = chart.addSeries(LWC.LineSeries, {
          color: 'transparent', lineWidth: 0, lastValueVisible: false, priceLineVisible: false,
          pointMarkersVisible: true, pointMarkersRadius: 2,
        })
        sarSeries.setData(sarData.map((v: number|null, i: number) => v !== null ? { time: times[i], value: v as number } : null).filter(Boolean) as any)
        overlaysRef.current.set('sar', sarSeries)
      }

      // Donchian channels
      if (indicators.has('donchian')) {
        const { upper: dcUp, mid: dcMid, lower: dcLo } = donchianFn(ohlcBars, indParams['donchian']?.[0] ?? 20)
        addLine('dc_up',  dcUp,  look.bull+'66', 1)
        addLine('dc_mid', dcMid, look.axis+'55', 1)
        addLine('dc_lo',  dcLo,  look.bear+'66', 1)
      }

      if (indicators.has('supertrend')) {
        const stResult = supertrendSeries(ohlcBars)
        const stLine = stResult.line
        const stTrend = stResult.trend
        const stUp = stLine.map((v, i) => (v !== null && stTrend[i] === 1) ? { time: times[i], value: v as number } : null).filter(Boolean)
        const stDn = stLine.map((v, i) => (v !== null && stTrend[i] === -1) ? { time: times[i], value: v as number } : null).filter(Boolean)
        const su = chart.addSeries(LWC.LineSeries, { color: look.bull, lineWidth: 1, lastValueVisible: false, priceLineVisible: false })
        const sd = chart.addSeries(LWC.LineSeries, { color: look.bear, lineWidth: 1, lastValueVisible: false, priceLineVisible: false })
        su.setData(stUp as any); sd.setData(stDn as any)
        overlaysRef.current.set('st_up', su); overlaysRef.current.set('st_dn', sd)
      }

      if (indicators.has('bb')) {
        const { upper, mid: bbMid, lower } = bollinger(closes, indParams['bb']?.[0] ?? 20, indParams['bb']?.[1] ?? 2)
        addLine('bb_up', upper, look.bull + '99', 1)
        addLine('bb_mid', bbMid, look.axis + '99', 1)
        addLine('bb_lo', lower, look.bear + '99', 1)
        // fill
        const fillSeries = chart.addSeries(LWC.AreaSeries, { lineColor: 'transparent', topColor: look.bull + '11', bottomColor: look.bear + '11', lastValueVisible: false })
        const fillData = upper.map((v, i) => (v !== null && lower[i] !== null) ? { time: times[i], value: v as number } : null).filter(Boolean)
        fillSeries.setData(fillData as any)
        overlaysRef.current.set('bb_fill', fillSeries)
      }

      const nextKey = `${candles.length}:${candles[0]?.time ?? 0}:${candles[candles.length - 1]?.time ?? 0}`
      const savedRange = preserveViewOnGrow && fitKeyRef.current && fitKeyRef.current !== nextKey
        ? chart.timeScale().getVisibleLogicalRange()
        : null
      if (!savedRange) {
        chart.timeScale().fitContent()
      } else if (savedRange) {
        try {
          chart.timeScale().setVisibleLogicalRange(savedRange)
        } catch {
          chart.timeScale().fitContent()
        }
      }
      fitKeyRef.current = nextKey
      setTimeout(() => {
        const r = chart.timeScale().getVisibleLogicalRange()
        if (r) {
          ;(window as any).__avizorRange = r
          window.dispatchEvent(new CustomEvent('avizor:syncrange', { detail: r }))
        }
        redrawCanvas()
      }, 60)
    }

    init()
  }, [candles, indicators, chartType, themeKey, hLines, ready, indParams, preserveViewOnGrow]) // eslint-disable-line

  // ── RSI pane ─────────────────────────────────────────────────────────────────
  // (se renderiza en un contenedor separado abajo — ver JSX)

  // ── Canvas trendlines ─────────────────────────────────────────────────────────
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const project = (t: number, p: number) => dataToPixel(t, p)

    tLinesRef.current.forEach((tl) => {
      const a = project(tl.t1, tl.p1)
      const b = project(tl.t2, tl.p2)
      if (!a || !b) return
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.strokeStyle = tl.color
      ctx.lineWidth = 1.5
      ctx.stroke()
    })

    rectsRef.current.forEach((r) => {
      const a = project(r.t1, r.p1)
      const b = project(r.t2, r.p2)
      if (!a || !b) return
      const x = Math.min(a.x, b.x)
      const y = Math.min(a.y, b.y)
      const w = Math.abs(b.x - a.x)
      const h = Math.abs(b.y - a.y)
      ctx.beginPath()
      ctx.rect(x, y, w, h)
      ctx.strokeStyle = r.color
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = r.color + '18'
      ctx.fill()
    })

    fibsRef.current.forEach((f) => {
      const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1.0]
      const FIB_COLORS = ['#f0f0f0', '#ffd700', '#ff9800', '#4caf50', '#ff9800', '#ffd700', '#f0f0f0']
      const top = Math.max(f.p1, f.p2)
      const bot = Math.min(f.p1, f.p2)
      const span = top - bot
      const left = project(f.t1, f.p1)?.x ?? 0
      FIB_LEVELS.forEach((lvl, i) => {
        const price = top - lvl * span
        const pt = project(f.t1, price)
        if (!pt) return
        ctx.beginPath()
        ctx.moveTo(left, pt.y)
        ctx.lineTo(canvas.width, pt.y)
        ctx.strokeStyle = FIB_COLORS[i] + 'aa'
        ctx.lineWidth = 1
        ctx.setLineDash([3, 3])
        ctx.stroke()
        ctx.setLineDash([])
        ctx.fillStyle = FIB_COLORS[i]
        ctx.font = '9px ui-monospace,monospace'
        ctx.fillText(`${(lvl * 100).toFixed(1)}%`, left + 4, pt.y - 2)
      })
    })

    if (draftLine) {
      const a = project(draftLine.t1, draftLine.p1)
      const b = project(draftLine.t2, draftLine.p2)
      if (a && b) {
        if (draftLine.type === 'rectangle') {
          ctx.beginPath()
          ctx.rect(
            Math.min(a.x, b.x),
            Math.min(a.y, b.y),
            Math.abs(b.x - a.x),
            Math.abs(b.y - a.y),
          )
          ctx.strokeStyle = drawColor
          ctx.lineWidth = 1.5
          ctx.setLineDash([4, 4])
          ctx.stroke()
          ctx.setLineDash([])
          ctx.fillStyle = drawColor + '10'
          ctx.fill()
        } else if (draftLine.type === 'ray') {
          const dx = b.x - a.x
          const dy = b.y - a.y
          const len = Math.sqrt(dx * dx + dy * dy) || 1
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(a.x + (dx / len) * 3000, a.y + (dy / len) * 3000)
          ctx.strokeStyle = drawColor
          ctx.lineWidth = 1.5
          ctx.setLineDash([4, 4])
          ctx.stroke()
          ctx.setLineDash([])
        } else {
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.strokeStyle = drawColor
          ctx.lineWidth = 1.5
          ctx.setLineDash([4, 4])
          ctx.stroke()
          ctx.setLineDash([])
        }
      }
    }
  }, [tLinesRef, rectsRef, fibsRef, draftLine, drawColor, dataToPixel])

  useEffect(() => {
    redrawCanvas()
  }, [redrawCanvas])

  useEffect(() => {
    if (!chartRef.current || !ready) return
    const ts = chartRef.current.timeScale()
    const onRange = () => redrawCanvas()
    ts.subscribeVisibleLogicalRangeChange(onRange)
    return () => ts.unsubscribeVisibleLogicalRangeChange(onRange)
  }, [ready, redrawCanvas])

  const getPos = (e: React.MouseEvent | React.TouchEvent, fromEnd = false) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    let src: { clientX: number; clientY: number } | undefined
    if ('touches' in e) {
      const te = e as React.TouchEvent
      src = fromEnd ? te.changedTouches[0] : te.touches[0] || te.changedTouches[0]
    } else {
      src = e as React.MouseEvent
    }
    if (!src) return null
    return { x: src.clientX - rect.left, y: src.clientY - rect.top }
  }

  const onPointerDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (drawTool === 'none') return
    e.preventDefault()
    e.stopPropagation()
    const pos = getPos(e)
    if (!pos || drawTool === 'hline') return
    drawStart.current = pos
    setIsDragging(true)
  }
  const onPointerMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawStart.current || drawTool === 'none' || drawTool === 'hline') return
    const pos = getPos(e)
    if (!pos) return
    const a = pixelToData(drawStart.current.x, drawStart.current.y)
    const b = pixelToData(pos.x, pos.y)
    if (!a || !b) return
    setDraftLine({ type: drawTool, t1: a.t, p1: a.p, t2: b.t, p2: b.p })
  }
  const onPointerUp = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawStart.current) return
    const pos = getPos(e, true)
    if (!pos) return
    const a = pixelToData(drawStart.current.x, drawStart.current.y)
    const b = pixelToData(pos.x, pos.y)
    if (!a || !b) {
      drawStart.current = null
      setIsDragging(false)
      setDraftLine(null)
      return
    }
    if (drawTool === 'trendline') {
      onTLineAdd({ id: Date.now(), t1: a.t, p1: a.p, t2: b.t, p2: b.p, color: drawColor })
    } else if (drawTool === 'ray') {
      const dt = b.t - a.t
      const dp = b.p - a.p
      const scale = 4
      onTLineAdd({
        id: Date.now(),
        t1: a.t,
        p1: a.p,
        t2: a.t + dt * scale,
        p2: a.p + dp * scale,
        color: drawColor,
      })
    } else if (drawTool === 'rectangle') {
      onRectAdd({ id: Date.now(), t1: a.t, p1: a.p, t2: b.t, p2: b.p, color: drawColor })
    } else if (drawTool === 'fibonacci') {
      onFibAdd({ id: Date.now(), t1: a.t, p1: a.p, t2: b.t, p2: b.p, color: drawColor })
    }
    drawStart.current = null
    setIsDragging(false)
    setDraftLine(null)
    requestAnimationFrame(() => redrawCanvas())
  }

  // ── Click para hline ─────────────────────────────────────────────────────────
  const onCanvasClick = (e: React.MouseEvent) => {
    if (drawTool !== 'hline' || !mainSeriesRef.current) return
    const rect = canvasRef.current!.getBoundingClientRect()
    const y = e.clientY - rect.top
    const price = mainSeriesRef.current.coordinateToPrice(y)
    if (price !== null && isFinite(price)) {
      const newLine: HLine = { id: Date.now(), price: parseFloat(price.toFixed(4)), color: drawColor }
      // bubble up via custom event
      window.dispatchEvent(new CustomEvent('avizor:hline', { detail: newLine }))
    }
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', inset: 0, zIndex: 5, touchAction: drawTool !== 'none' ? 'none' : 'auto', pointerEvents: drawTool !== 'none' ? 'auto' : 'none', cursor: drawTool !== 'none' ? 'crosshair' : 'default' }}
        onMouseDown={onPointerDown} onMouseMove={onPointerMove} onMouseUp={onPointerUp}
        onTouchStart={onPointerDown} onTouchMove={onPointerMove} onTouchEnd={onPointerUp}
        onClick={onCanvasClick}
      />
    </div>
  )
}


// ── Bottom Sheets ─────────────────────────────────────────────────────────────
function BottomSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000a', zIndex: 350, display: 'flex', alignItems: 'flex-end' }} onClick={onClose}>
      <div style={{ background: '#111', borderRadius: '18px 18px 0 0', border: '1px solid #222', padding: '16px 16px calc(28px + env(safe-area-inset-bottom) + 56px)', width: '100%', maxHeight: '78vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <div style={{ width: 36, height: 4, background: '#333', borderRadius: 2, margin: '0 auto 14px' }} />
        <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 16 }}>{title}</div>
        {children}
      </div>
    </div>
  )
}

function IndicatorSheet({ indicators, onToggle, look, indParams, onParamChange }: {
  indicators: Set<IndicatorId>; onToggle: (id: IndicatorId) => void; look: ReturnType<typeof applyVisualTheme>;
  indParams: IndParams; onParamChange: (id: IndicatorId, idx: number, val: number) => void
}) {
  const [expanded, setExpanded] = useState<Set<IndicatorId>>(new Set())
  const overlays = INDICATORS.filter(i => !i.isOsc)
  const oscs     = INDICATORS.filter(i =>  i.isOsc)
  const toggle = (id: IndicatorId) => { const n = new Set(expanded); n.has(id) ? n.delete(id) : n.add(id); setExpanded(n) }
  const IcoGear = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 15a3 3 0 100-6 3 3 0 000 6z"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>

  const renderInd = (ind: typeof INDICATORS[0]) => {
    const meta = IND_PARAM_META[ind.id]
    const params = indParams[ind.id] ?? DEFAULT_IND_PARAMS[ind.id] ?? []
    const isExpanded = expanded.has(ind.id)
    return (
      <div key={ind.id} style={{ borderBottom:'1px solid #22222e' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 0' }}>
          <div style={{ display:'flex', alignItems:'center', gap:6, flex:1 }}>
            <span style={{ fontSize:13, color:'#ccc' }}>{ind.label}</span>
            {meta && (
              <button onClick={() => toggle(ind.id)} style={{ background:'none', border:'none', cursor:'pointer', padding:'0 2px', display:'flex', alignItems:'center',
                color: isExpanded ? look.bull : '#444', borderRadius:4 }}>
                <IcoGear />
              </button>
            )}
          </div>
          <button onClick={() => onToggle(ind.id)} style={{ width:38, height:22, borderRadius:11, border:'none', cursor:'pointer', position:'relative',
            background: indicators.has(ind.id) ? look.bull : '#2a2a2a', flexShrink:0 }}>
            <div style={{ position:'absolute', top:3, width:16, height:16, borderRadius:'50%', background:'#fff', transition:'left 0.15s',
              left: indicators.has(ind.id) ? 19 : 3 }} />
          </button>
        </div>
        {isExpanded && meta && (
          <div style={{ padding:'0 0 12px 4px', display:'flex', gap:14, flexWrap:'wrap' }}>
            {meta.map((m, idx) => (
              <div key={idx} style={{ display:'flex', flexDirection:'column', gap:3 }}>
                <span style={{ fontSize:9, color:'#555', letterSpacing:'0.8px' }}>{m.label.toUpperCase()}</span>
                <input type="number" min={m.min} max={m.max} step={m.step}
                  value={params[idx] ?? DEFAULT_IND_PARAMS[ind.id]?.[idx] ?? m.min}
                  onChange={e => { const v = parseFloat(e.target.value); if (!isNaN(v)) onParamChange(ind.id, idx, v) }}
                  style={{ width:62, padding:'4px 8px', borderRadius:7, border:`1px solid ${look.bull}44`,
                    background:'#22222e', color: look.bull, fontSize:12, outline:'none', textAlign:'center' }} />
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div style={{ fontSize:10, color:'#555', letterSpacing:1, marginBottom:8 }}>OVERLAYS</div>
      {overlays.map(ind => renderInd(ind))}
      <div style={{ fontSize:10, color:'#555', letterSpacing:1, margin:'14px 0 8px' }}>OSCILADORES (panel inferior)</div>
      {oscs.map(ind => renderInd(ind))}
    </>
  )
}

function DrawSheet({ drawTool, onTool, drawColor, onColor, onClearHLines, onClearTLines }:
  { drawTool: DrawTool; onTool: (t: DrawTool) => void; drawColor: string; onColor: (c: string) => void; onClearHLines: () => void; onClearTLines: () => void }) {
  const tools: {id: DrawTool; label: string; icon: string}[] = [
    { id:'none',      label:'Cursor',    icon:'↖' },
    { id:'hline',     label:'H. Línea',  icon:'—' },
    { id:'trendline', label:'Tendencia', icon:'/' },
    { id:'ray',       label:'Rayo',      icon:'→' },
    { id:'rectangle', label:'Rectángulo',icon:'□' },
    { id:'fibonacci', label:'Fibonacci', icon:'φ' },
  ]
  return (
    <>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8, marginBottom:16 }}>
        {tools.map(t => (
          <button key={t.id} onClick={() => onTool(t.id)} style={{ padding:'10px 0', borderRadius:10, border:`1px solid ${drawTool===t.id?'#c9a84c':'#222'}`,
            background: drawTool===t.id?'#c9a84c18':'#22222e', color: drawTool===t.id?'#c9a84c':'#666', fontSize:11, fontWeight:600, cursor:'pointer' }}>
            <div style={{ fontSize:16, marginBottom:2 }}>{t.icon}</div>
            {t.label}
          </button>
        ))}
      </div>
      <div style={{ fontSize:10, color:'#555', letterSpacing:1, marginBottom:8 }}>COLOR</div>
      <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:16 }}>
        {DRAW_COLORS.map(c => (
          <button key={c} onClick={() => onColor(c)} style={{ width:28, height:28, borderRadius:'50%', background:c, border:`2px solid ${drawColor===c?'#fff':'transparent'}`, cursor:'pointer' }} />
        ))}
      </div>
      <div style={{ display:'flex', gap:8 }}>
        <button onClick={onClearHLines} style={{ flex:1, padding:'9px 0', borderRadius:10, border:'1px solid #333', background:'#22222e', color:'#888', fontSize:12, cursor:'pointer' }}>Borrar H</button>
        <button onClick={onClearTLines} style={{ flex:1, padding:'9px 0', borderRadius:10, border:'1px solid #333', background:'#22222e', color:'#888', fontSize:12, cursor:'pointer' }}>Borrar todo</button>
      </div>
    </>
  )
}

function StyleSheet({ themeKey, onTheme, chartType, onChartType }:
  { themeKey: string; onTheme: (k: string) => void; chartType: ChartType; onChartType: (t: ChartType) => void }) {
  return (
    <>
      <div style={{ fontSize:10, color:'#555', letterSpacing:1, marginBottom:10 }}>TEMA VISUAL</div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:18 }}>
        {THEMES.map(th => {
          const l = applyVisualTheme(th.theme as any)
          return (
            <button key={th.key} onClick={() => onTheme(th.key)} style={{ padding:'10px 12px', borderRadius:10, textAlign:'left', cursor:'pointer',
              border:`1px solid ${themeKey===th.key?l.bull:'#222'}`, background: themeKey===th.key?l.bull+'18':'#22222e' }}>
              <div style={{ display:'flex', gap:4, marginBottom:6 }}>
                {[l.bull, l.bear, l.ema20, l.ema50, l.ema200].map((c,i) => <span key={i} style={{ width:14, height:14, borderRadius:3, background:c, display:'inline-block' }} />)}
              </div>
              <div style={{ fontSize:12, fontWeight:600, color: themeKey===th.key?l.bull:'#aaa' }}>{th.name}</div>
            </button>
          )
        })}
      </div>
      <div style={{ fontSize:10, color:'#555', letterSpacing:1, marginBottom:10 }}>TIPO DE VELA</div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
        {CHART_TYPES.map(ct => (
          <button key={ct.id} onClick={() => onChartType(ct.id)} style={{ padding:'9px 0', borderRadius:10, cursor:'pointer',
            border:`1px solid ${chartType===ct.id?'#00ff87':'#222'}`, background: chartType===ct.id?'#00ff8718':'#22222e',
            color: chartType===ct.id?'#00ff87':'#666', fontSize:12, fontWeight:600 }}>
            {ct.label}
          </button>
        ))}
      </div>
    </>
  )
}

function ProfilesSheet({ profiles, onSave, onLoad, onDelete }:
  { profiles: Profile[]; onSave: (name: string) => void; onLoad: (p: Profile) => void; onDelete: (id: string) => void }) {
  const [name, setName] = useState('')
  return (
    <>
      <div style={{ display:'flex', gap:8, marginBottom:16 }}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Nombre del perfil..."
          style={{ flex:1, background:'#22222e', border:'1px solid #333', borderRadius:10, padding:'9px 14px', color:'#fff', fontSize:13, outline:'none' }} />
        <button onClick={() => { if(name.trim()) { onSave(name.trim()); setName('') } }}
          style={{ padding:'9px 16px', borderRadius:10, border:'none', background: name?'#00ff87':'#22222e', color: name?'#000':'#555', fontWeight:700, cursor: name?'pointer':'default' }}>
          Guardar
        </button>
      </div>
      {profiles.length === 0 && <div style={{ textAlign:'center', padding:20, color:'#444', fontSize:13 }}>Sin perfiles guardados</div>}
      {profiles.map(p => (
        <div key={p.id} style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 0', borderBottom:'1px solid #22222e' }}>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:13, color:'#ccc' }}>{p.name}</div>
            <div style={{ fontSize:10, color:'#555', marginTop:2 }}>{p.indicators.join(', ') || 'Sin indicadores'} · {p.themeKey}</div>
          </div>
          <button onClick={() => onLoad(p)} style={{ padding:'5px 12px', borderRadius:8, border:'1px solid #333', background:'#22222e', color:'#aaa', fontSize:11, cursor:'pointer' }}>Cargar</button>
          <button onClick={() => onDelete(p.id)} style={{ padding:'5px 8px', borderRadius:8, border:'1px solid #2a1a1a', background:'#22222e', color:'#ef4444', fontSize:11, cursor:'pointer' }}>✕</button>
        </div>
      ))}
    </>
  )
}

// ── RSI Panel ─────────────────────────────────────────────────────────────────
function RsiPanel({ candles, look, indParams }: { candles: Candle[]; look: ReturnType<typeof applyVisualTheme>; indParams: IndParams }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current || candles.length === 0) return
    let cancelled = false
    const init = async () => {
      const LWC = await import('lightweight-charts')
      if (cancelled || !ref.current) return
      const chart = LWC.createChart(ref.current, {
        autoSize: true,
        layout: { background: { type: LWC.ColorType.Solid, color: look.background }, textColor: look.axis, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', attributionLogo: false },
        grid: { vertLines: { color: look.grid, style: LWC.LineStyle.Dashed }, horzLines: { color: look.grid, style: LWC.LineStyle.Dashed } },
        rightPriceScale: { borderColor: look.grid, scaleMargins: { top: 0.1, bottom: 0.1 } },
        timeScale: { borderColor: look.grid, timeVisible: false, visible: false },
        crosshair: { vertLine: { color: look.crosshairColor }, horzLine: { color: look.crosshairColor } },
      })
      const rsiSeries = chart.addSeries(LWC.LineSeries, { color: look.ema20, lineWidth: 1, lastValueVisible: true, priceLineVisible: false })
      const closes = candles.map(c => c.close)
      const rsiData = rsiSeries_(closes, indParams['rsi']?.[0] ?? 14)
      rsiSeries.setData(rsiData.map((v, i) => v !== null ? { time: candles[i].time, value: v as number } : null).filter(Boolean) as any)
      // Overbought/oversold lines
      const ob = rsiSeries.createPriceLine({ price: 70, color: look.bear+'99', lineWidth: 1, lineStyle: 2, axisLabelVisible: false })
      const os = rsiSeries.createPriceLine({ price: 30, color: look.bull+'99', lineWidth: 1, lineStyle: 2, axisLabelVisible: false })
      chart.timeScale().fitContent()
      const savedRange = (window as any).__avizorRange
      if (savedRange) { try { chart.timeScale().setVisibleLogicalRange(savedRange) } catch {} }
      const syncRsi = (e: Event) => { const r = (e as CustomEvent).detail; if (r) { try { chart.timeScale().setVisibleLogicalRange(r) } catch {} } }
      window.addEventListener('avizor:syncrange', syncRsi)
      return () => { window.removeEventListener('avizor:syncrange', syncRsi); chart.remove() }
    }
    const p = init()
    return () => { cancelled = true; p.then(fn => fn?.()) }
  }, [candles, look.background, indParams]) // eslint-disable-line
  return <div ref={ref} style={{ width:'100%', height:'100%' }} />
}

// ── MACD Panel ────────────────────────────────────────────────────────────────
function MacdPanel({ candles, look, indParams }: { candles: Candle[]; look: ReturnType<typeof applyVisualTheme>; indParams: IndParams }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current || candles.length === 0) return
    let cancelled = false
    const init = async () => {
      const LWC = await import('lightweight-charts')
      if (cancelled || !ref.current) return
      const chart = LWC.createChart(ref.current, {
        autoSize: true,
        layout: { background: { type: LWC.ColorType.Solid, color: look.background }, textColor: look.axis, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', attributionLogo: false },
        grid: { vertLines: { color: look.grid, style: LWC.LineStyle.Dashed }, horzLines: { color: look.grid, style: LWC.LineStyle.Dashed } },
        rightPriceScale: { borderColor: look.grid, scaleMargins: { top: 0.1, bottom: 0.1 } },
        timeScale: { borderColor: look.grid, timeVisible: false, visible: false, rightOffset: 12 },
        crosshair: { vertLine: { color: look.crosshairColor }, horzLine: { color: look.crosshairColor } },
      })
      const closes = candles.map(c => c.close)
      const { macd, signal, hist } = macdSeries(closes, indParams['macd']?.[0] ?? 12, indParams['macd']?.[1] ?? 26, indParams['macd']?.[2] ?? 9)
      const times = candles.map(c => c.time)
      const histSeries = chart.addSeries(LWC.HistogramSeries, { priceScaleId: 'right', lastValueVisible: false })
      histSeries.setData(hist.map((v, i) => v !== null ? { time: times[i], value: v as number, color: (v as number) >= 0 ? look.bull+'bb' : look.bear+'bb' } : null).filter(Boolean) as any)
      const macdLine   = chart.addSeries(LWC.LineSeries, { color: look.ema20,  lineWidth: 1, lastValueVisible: false, priceLineVisible: false })
      const signalLine = chart.addSeries(LWC.LineSeries, { color: look.ema200, lineWidth: 1, lastValueVisible: false, priceLineVisible: false })
      macdLine.setData(macd.map((v, i) => v !== null ? { time: times[i], value: v as number } : null).filter(Boolean) as any)
      signalLine.setData(signal.map((v, i) => v !== null ? { time: times[i], value: v as number } : null).filter(Boolean) as any)
      chart.timeScale().fitContent()
      const savedRangeMacd = (window as any).__avizorRange
      if (savedRangeMacd) { try { chart.timeScale().setVisibleLogicalRange(savedRangeMacd) } catch {} }
      const syncMacd = (e: Event) => { const r = (e as CustomEvent).detail; if (r) { try { chart.timeScale().setVisibleLogicalRange(r) } catch {} } }
      window.addEventListener('avizor:syncrange', syncMacd)
      return () => { window.removeEventListener('avizor:syncrange', syncMacd); chart.remove() }
    }
    const p = init()
    return () => { cancelled = true; p.then(fn => fn?.()) }
  }, [candles, look.background, indParams]) // eslint-disable-line
  return <div ref={ref} style={{ width:'100%', height:'100%' }} />
}

// ── Generic Oscillator Panel ─────────────────────────────────────────────────
type OscId = 'stochrsi' | 'wpr' | 'cci' | 'obv' | 'adx' | 'mfi'
const OSC_META: Record<OscId, { label: string; refLo?: number; refHi?: number }> = {
  stochrsi: { label:'Stoch RSI',   refLo: 20,   refHi: 80  },
  wpr:      { label:'Williams %R', refLo: -80,  refHi: -20 },
  cci:      { label:'CCI 20',      refLo: -100, refHi: 100 },
  obv:      { label:'OBV' },
  adx:      { label:'ADX 14',      refHi: 25 },
  mfi:      { label:'MFI 14',      refLo: 20,   refHi: 80  },
}

function OscPanel({ id, candles, look, indParams }: { id: OscId; candles: Candle[]; look: ReturnType<typeof applyVisualTheme>; indParams: IndParams }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current || candles.length === 0) return
    let cancelled = false
    const init = async () => {
      const LWC = await import('lightweight-charts')
      if (cancelled || !ref.current) return
      const chart = LWC.createChart(ref.current, {
        autoSize: true,
        layout: { background: { type: LWC.ColorType.Solid, color: look.background }, textColor: look.axis, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', attributionLogo: false },
        grid: { vertLines: { color: look.grid, style: LWC.LineStyle.Dashed }, horzLines: { color: look.grid, style: LWC.LineStyle.Dashed } },
        rightPriceScale: { borderColor: look.grid, scaleMargins: { top: 0.08, bottom: 0.08 } },
        timeScale: { borderColor: look.grid, timeVisible: false, visible: false, rightOffset: 12 },
        crosshair: { vertLine: { color: look.crosshairColor }, horzLine: { color: look.crosshairColor } },
      })
      const closes = candles.map(c => c.close)
      const times = candles.map(c => c.time)
      const ohlcBars: OhlcBar[] = candles.map(c => [c.open, c.close, c.low, c.high] as OhlcBar)
      const volumes = candles.map(c => c.volume)
      let seriesData: (number|null)[] = []
      if (id === 'stochrsi') { const p = indParams['stochrsi']?.[0] ?? 14; seriesData = stochRsiSeries(closes, p, p) }
      else if (id === 'wpr')  { seriesData = williamsRFn(ohlcBars, indParams['wpr']?.[0] ?? 14) }
      else if (id === 'cci')  { seriesData = cciSeries(ohlcBars, indParams['cci']?.[0] ?? 20) }
      else if (id === 'obv')  { seriesData = obvSeries(ohlcBars, volumes) }
      else if (id === 'adx')  { const r = adxSeries(ohlcBars, indParams['adx']?.[0] ?? 14); seriesData = r.adx }
      else if (id === 'mfi')  { seriesData = mfiSeries(ohlcBars, volumes, indParams['mfi']?.[0] ?? 14) }
      const series = chart.addSeries(LWC.LineSeries, { color: look.ema50, lineWidth: 1, lastValueVisible: true, priceLineVisible: false })
      series.setData(seriesData.map((v, i) => v !== null ? { time: times[i], value: v as number } : null).filter(Boolean) as any)
      const meta = OSC_META[id]
      if (meta.refLo !== undefined) series.createPriceLine({ price: meta.refLo, color: look.bull+'88', lineWidth: 1, lineStyle: 2, axisLabelVisible: false })
      if (meta.refHi !== undefined) series.createPriceLine({ price: meta.refHi, color: look.bear+'88', lineWidth: 1, lineStyle: 2, axisLabelVisible: false })
      chart.timeScale().fitContent()
      const savedRangeOsc = (window as any).__avizorRange
      if (savedRangeOsc) { try { chart.timeScale().setVisibleLogicalRange(savedRangeOsc) } catch {} }
      const syncOsc = (e: Event) => { const r = (e as CustomEvent).detail; if (r) { try { chart.timeScale().setVisibleLogicalRange(r) } catch {} } }
      window.addEventListener('avizor:syncrange', syncOsc)
      return () => { window.removeEventListener('avizor:syncrange', syncOsc); chart.remove() }
    }
    const p = init()
    return () => { cancelled = true; p.then(fn => fn?.()) }
  }, [candles, look.background, indParams]) // eslint-disable-line
  return <div ref={ref} style={{ width:'100%', height:'100%' }} />
}

// workaround: re-export rsiSeries as rsiSeries_ to avoid naming conflict with the import
import { rsiSeries as rsiSeries_ } from '@/lib/chartMath'




// ── Main Page ─────────────────────────────────────────────────────────────────
function ChartPageInner() {
  const searchParams = useSearchParams()
  const initTicker = searchParams.get('ticker') || 'NVDA'
  const [ticker,       setTicker]       = useState(initTicker)
  const [search,       setSearch]       = useState(initTicker)
  const [tfIdx,        setTfIdx]        = useState(0) // default 1H
  const [activePeriod, setActivePeriod] = useState(TIMEFRAMES[0].defaultPeriod)
  const [watchId,      setWatchId]      = useState('acciones')
  const [searchResults, setSearchResults] = useState<{symbol:string;name?:string}[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [candles,      setCandles]      = useState<Candle[]>([])
  const [loading,      setLoading]      = useState(true)
  const [error,        setError]        = useState<string|null>(null)
  const [lastPrice,    setLastPrice]    = useState<number|null>(null)
  const [lastChange,   setLastChange]   = useState<number|null>(null)
  const isPositive = (lastChange ?? 0) >= 0
  const [sheet,      setSheet]      = useState<Sheet>(null)
  const [drawTool,   setDrawTool]   = useState<DrawTool>('none')
  const [drawColor,  setDrawColor]  = useState(DRAW_COLORS[0])
  const [hLines,     setHLines]     = useState<HLine[]>([])
  const [tLines,     setTLines]     = useState<TLine[]>([])
  const [rects,      setRects]      = useState<Rect[]>([])
  const [fibs,       setFibs]       = useState<Fib[]>([])
  const tLinesRef = useRef<TLine[]>([])
  const rectsRef  = useRef<Rect[]>([])
  const fibsRef   = useRef<Fib[]>([])
  const chartRef  = useRef<any>(null)
  const histExpandLock = useRef(false)
  const [preserveHistView, setPreserveHistView] = useState(false)

  const [themeKey,   setThemeKey]   = useState('dark')
  const [chartType,  setChartType]  = useState<ChartType>('candles')
  const [indicators, setIndicators] = useState<Set<IndicatorId>>(new Set(['ema20','vol']))
  const [profiles,   setProfiles]   = useState<Profile[]>([])
  const [indParams,  setIndParams]  = useState<IndParams>(DEFAULT_IND_PARAMS)
  // Cargar preferencias guardadas solo en cliente (evita error de hidratación)
  useEffect(() => {
    setThemeKey(lsGet('av_theme', 'dark'))
    setChartType(lsGet('av_ctype', 'candles') as ChartType)
    setIndicators(new Set(lsGetJ<IndicatorId[]>('av_inds', ['ema20','vol'])))
    setProfiles(lsGetJ<Profile[]>('av_profiles', []))
    setIndParams({ ...DEFAULT_IND_PARAMS, ...lsGetJ<IndParams>('av_params', {}) })
  }, [])
  const updateParam = (id: IndicatorId, idx: number, val: number) => {
    setIndParams(prev => {
      const cur = [...(prev[id] ?? DEFAULT_IND_PARAMS[id] ?? [])]
      cur[idx] = val
      const next = { ...prev, [id]: cur }
      lsSet('av_params', JSON.stringify(next))
      return next
    })
  }

  // keep refs in sync
  useEffect(() => { tLinesRef.current = tLines }, [tLines])
  useEffect(() => { rectsRef.current = rects }, [rects])
  useEffect(() => { fibsRef.current = fibs }, [fibs])

  // Búsqueda de tickers vía API real
  useEffect(() => {
    if (!search || search.length < 1) { setSearchResults([]); return }
    const timer = setTimeout(async () => {
      setSearchLoading(true)
      try {
        const res = await fetch(`${API_URL}/api/market/search?q=${encodeURIComponent(search)}&limit=10`)
        if (res.ok) {
          const json = await res.json()
          const results = json.results || json.data || []
          setSearchResults(results.map((r: any) => ({ symbol: r.symbol || r.ticker || r, name: r.name || r.longname || '' })))
        }
      } catch {}
      finally { setSearchLoading(false) }
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const tf = TIMEFRAMES[tfIdx] ?? TIMEFRAMES[0]
  const periodOpts = PERIOD_OPTIONS[tf.interval] ?? PERIOD_OPTIONS['1d']

  // reset período cuando cambia el timeframe
  useEffect(() => {
    setActivePeriod(tf.defaultPeriod)
    setPreserveHistView(false)
  }, [tfIdx])

  useEffect(() => {
    setPreserveHistView(false)
  }, [ticker])

  const themeEntry = THEMES.find(t => t.key === themeKey) ?? THEMES[0]
  const themeObj = themeEntry.theme
  const isLight  = themeEntry.isLight ?? false
  const look = applyVisualTheme(themeObj as any)
  const oscIndicators: IndicatorId[] = ['rsi','macd','stochrsi','wpr','cci','obv','adx','mfi']
  const hasOsc = oscIndicators.some(id => indicators.has(id))
  const wl = WATCHLISTS.find(w => w.id === watchId) ?? WATCHLISTS[0]

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const data = await fetchCandles(ticker, tf.interval, activePeriod)
      if (data.length < 2) throw new Error('Sin datos')
      setCandles(data)
      const last = data[data.length - 1], prev = data[data.length - 2]
      setLastPrice(last.close)
      setLastChange(((last.close - prev.close) / prev.close) * 100)
    } catch(e: any) { setError(e.message || 'Error') }
    finally { setLoading(false) }
  }, [ticker, tf, activePeriod])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart || candles.length < 20) return
    const ts = chart.timeScale()
    const onRange = () => {
      if (histExpandLock.current) return
      const range = ts.getVisibleLogicalRange()
      if (!range || range.from > 14) return
      const idx = periodOpts.findIndex((p) => p.period === activePeriod)
      const next = idx >= 0 ? periodOpts[idx + 1] : periodOpts[0]
      if (!next || next.period === activePeriod) return
      histExpandLock.current = true
      setPreserveHistView(true)
      setActivePeriod(next.period)
      window.setTimeout(() => {
        histExpandLock.current = false
      }, 1500)
    }
    ts.subscribeVisibleLogicalRangeChange(onRange)
    return () => ts.unsubscribeVisibleLogicalRangeChange(onRange)
  }, [candles.length, activePeriod, periodOpts])

  // listen for hline events from chart canvas
  useEffect(() => {
    const handler = (e: Event) => setHLines(prev => [...prev, (e as CustomEvent).detail])
    window.addEventListener('avizor:hline', handler)
    return () => window.removeEventListener('avizor:hline', handler)
  }, [])

  const toggleInd = (id: IndicatorId) => setIndicators(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id)
    lsSet('av_inds', JSON.stringify(Array.from(n))); return n
  })
  const saveProfile = (name: string) => {
    const p: Profile = { id: Date.now().toString(), name, indicators: Array.from(indicators) as IndicatorId[], themeKey, chartType }
    const next = [...profiles, p]; setProfiles(next); lsSet('av_profiles', JSON.stringify(next))
  }
  const loadProfile = (p: Profile) => {
    setIndicators(new Set(p.indicators)); setThemeKey(p.themeKey); setChartType(p.chartType)
    lsSet('av_inds', JSON.stringify(p.indicators)); lsSet('av_theme', p.themeKey); lsSet('av_ctype', p.chartType)
  }
  const deleteProfile = (id: string) => {
    const next = profiles.filter(p => p.id !== id); setProfiles(next); lsSet('av_profiles', JSON.stringify(next))
  }

  const [showSearch, setShowSearch] = useState(false)

  // SVG icons inline
  const IcoIndicators = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
  const IcoDraw       = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
  const IcoStyle      = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 011.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>
  const IcoProfile    = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
  const IcoSearch     = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
  const IcoReload     = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/></svg>

  const CHART_TAB_ITEMS: { id: Sheet; label: string; active: boolean }[] = [
    { id: 'ind', label: 'Indicadores', active: indicators.size > 0 },
    { id: 'draw', label: 'Dibujos', active: drawTool !== 'none' },
    { id: 'style', label: 'Estilo', active: false },
    { id: 'profiles', label: 'Perfiles', active: profiles.length > 0 },
  ]

  const chartViewportHeight = 'calc(100dvh - 64px - env(safe-area-inset-bottom))'

  return (
    <div style={{ height: chartViewportHeight, background: look.background, color: isLight ? '#2a2a38' : '#fff', fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif', display:'flex', flexDirection:'column', overflow:'hidden' }}>

      {/* ── Search overlay ───────────────────────────────────────────── */}
      {showSearch && (
        <div style={{ position:'fixed', inset:0, zIndex:400, background: look.background, display:'flex', flexDirection:'column' }}>
          {/* Barra de búsqueda */}
          <div style={{ display:'flex', gap:10, alignItems:'center', padding:'12px 14px 10px', borderBottom:`1px solid ${look.grid}33` }}>
            <div style={{ flex:1, display:'flex', alignItems:'center', background: isLight ? '#f4f4f5' : '#22222e', borderRadius:10, padding:'0 12px', border:`1px solid ${look.grid}` }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={isLight ? '#888':'#555'} strokeWidth="2" strokeLinecap="round" style={{ flexShrink:0, marginRight:8 }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input autoFocus value={search} onChange={e => setSearch(e.target.value.toUpperCase())}
                placeholder="Acciones, Crypto, Forex, Índices…"
                style={{ flex:1, background:'none', border:'none', padding:'11px 0', color: isLight ? '#2a2a38' : '#fff', fontSize:14, outline:'none' }} />
              {search && <button onClick={() => setSearch('')} style={{ background:'none', border:'none', color:'#888', fontSize:15, cursor:'pointer', padding:'0 0 0 6px' }}>✕</button>}
            </div>
            <button onClick={() => { setShowSearch(false); setSearch('') }} style={{ color: look.bull, background:'none', border:'none', fontSize:13, cursor:'pointer', fontWeight:700, flexShrink:0 }}>Cancelar</button>
          </div>

          <div style={{ flex:1, overflowY:'auto' }}>
            {search ? (
              /* Búsqueda libre */
              <div>
                {searchLoading && <div style={{ padding:'12px 16px', fontSize:12, color:'#555' }}>Buscando…</div>}
                {(searchResults.length > 0 ? searchResults.map(r => r.symbol) : WATCHLISTS.flatMap(w => w.tickers).filter((t,i,a) => a.indexOf(t)===i && t.startsWith(search))).slice(0,10).map(t => {
                  const name = searchResults.find(r => r.symbol === t)?.name
                  return (
                  <div key={t} onClick={() => { setTicker(t); setSearch(''); setShowSearch(false) }}
                    style={{ padding:'13px 16px', borderBottom:`1px solid ${look.grid}18`, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'space-between',
                      background: ticker===t ? look.bull+'12' : 'transparent' }}>
                    <div>
                      <span style={{ fontWeight:700, fontSize:14, color: ticker===t ? look.bull : isLight ? '#2a2a38' : '#ddd' }}>{t}</span>
                      {name && <div style={{ fontSize:10, color:'#555', marginTop:1 }}>{name}</div>}
                    </div>
                    {ticker===t && <span style={{ fontSize:10, color: look.bull }}>● activo</span>}
                  </div>
                )})}
                <div onClick={() => { setTicker(search); setSearch(''); setShowSearch(false) }}
                  style={{ padding:'13px 16px', color: look.bull, cursor:'pointer', fontSize:13, fontWeight:700, borderTop:`1px solid ${look.grid}22` }}>
                  Cargar "{search}" directamente →
                </div>
              </div>
            ) : (
              /* Watchlists por categoría */
              <div>
                {/* Tabs de categoría */}
                <div style={{ display:'flex', gap:6, padding:'10px 14px 8px', overflowX:'auto', borderBottom:`1px solid ${look.grid}22` }}>
                  {WATCHLISTS.map(w => (
                    <button key={w.id} onClick={() => setWatchId(w.id)} style={{
                      flexShrink:0, padding:'5px 14px', borderRadius:20, fontSize:11, cursor:'pointer', fontWeight: watchId===w.id ? 700 : 400,
                      border:`1px solid ${watchId===w.id ? look.bull : look.grid+'55'}`,
                      background: watchId===w.id ? look.bull+'20' : isLight ? '#f4f4f5' : '#22222e',
                      color: watchId===w.id ? look.bull : isLight ? '#555' : '#888',
                    }}>{w.label}</button>
                  ))}
                </div>
                {/* Tickers de la categoría */}
                {wl.tickers.map(t => (
                  <div key={t} onClick={() => { setTicker(t); setShowSearch(false) }}
                    style={{ padding:'13px 16px', borderBottom:`1px solid ${look.grid}18`, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'space-between',
                      background: ticker===t ? look.bull+'10' : 'transparent' }}>
                    <span style={{ fontWeight:700, fontSize:14, color: ticker===t ? look.bull : isLight ? '#2a2a38' : '#ddd' }}>{t}</span>
                    {ticker===t && <span style={{ fontSize:10, color: look.bull }}>● activo</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Top header bar ───────────────────────────────────────────── */}
      <div style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 12px 8px', borderBottom:`1px solid ${look.grid}33`, flexShrink:0 }}>
        {/* Ticker + price */}
        <button onClick={() => setShowSearch(true)} style={{ display:'flex', alignItems:'baseline', gap:6, background:'none', border:'none', cursor:'pointer', padding:0, flex:1, minWidth:0 }}>
          <span style={{ fontSize:16, fontWeight:800, letterSpacing:'-0.5px', color: isLight ? '#2a2a38' : '#fff', whiteSpace:'nowrap' }}>{ticker}</span>
          {lastPrice && <>
            <span style={{ fontSize:15, fontWeight:700, color: isLight ? '#2a2a38' : '#fff' }}>
              {lastPrice.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 })}
            </span>
            <span style={{ fontSize:12, fontWeight:700, color: isPositive ? look.bull : look.bear }}>
              {isPositive?'+':''}{lastChange?.toFixed(2)}%
            </span>
          </>}
          {loading && <span style={{ fontSize:10, color:'#444', marginLeft:4 }}>cargando…</span>}
        </button>

        <div style={{ display:'flex', gap:4, flexShrink:0 }}>
          <button onClick={() => setShowSearch(true)} title="Buscar" style={{ width:34, height:32, borderRadius:8, border:`1px solid ${look.grid}55`, background: isLight ? '#f4f4f5' : '#1a1a24', color: isLight ? '#555' : '#aaa', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <IcoSearch />
          </button>
          <button onClick={load} title="Recargar" style={{ width:34, height:32, borderRadius:8, border:`1px solid ${look.grid}55`, background: isLight ? '#f4f4f5' : '#1a1a24', color:'#888', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <IcoReload />
          </button>
        </div>
      </div>

      {/* ── Timeframes ───────────────────────────────────────────────── */}
      <div style={{ display:'flex', gap:0, padding:'0 12px', borderBottom:`1px solid ${look.grid}33`, flexShrink:0 }}>
        {TIMEFRAMES.map((t, i) => (
          <button key={t.label} onClick={() => setTfIdx(i)} style={{
            padding:'6px 10px 4px', background:'none', border:'none',
            borderBottom:`2px solid ${tfIdx===i ? look.bull : 'transparent'}`,
            cursor:'pointer', fontSize:11, fontWeight: tfIdx===i ? 700 : 500,
            color: tfIdx===i ? look.bull : '#555', letterSpacing:'0.3px',
          }}>{t.label}</button>
        ))}
        {/* Active indicators chips */}
        <div style={{ display:'flex', gap:4, alignItems:'center', marginLeft:'auto', paddingRight:4 }}>
          {Array.from(indicators).slice(0,3).map(id => (
            <span key={id} style={{ fontSize:9, color: look.bull, background: look.bull+'18', border:`1px solid ${look.bull}33`, borderRadius:4, padding:'1px 5px', letterSpacing:'0.3px' }}>
              {id.toUpperCase()}
            </span>
          ))}
          {indicators.size > 3 && <span style={{ fontSize:9, color: isLight ? '#aaa':'#555' }}>+{indicators.size-3}</span>}
        </div>
      </div>

      {/* ── Pestañas Indicadores / Dibujos (visibles) ───────────────── */}
      <div style={{
        display: 'flex',
        gap: 6,
        padding: '8px 10px',
        borderBottom: `1px solid ${look.grid}33`,
        flexShrink: 0,
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
      }}>
        {CHART_TAB_ITEMS.map((tab) => {
          const open = sheet === tab.id
          return (
            <button
              key={tab.id!}
              type="button"
              onClick={() => setSheet(open ? null : tab.id)}
              style={{
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                minHeight: 36,
                padding: '0 12px',
                borderRadius: 10,
                cursor: 'pointer',
                border: `1px solid ${open ? look.bull : tab.active ? look.bull + '55' : look.grid + '66'}`,
                background: open ? look.bull + '22' : isLight ? '#f4f4f5' : '#16161e',
                color: open ? look.bull : tab.active ? look.bull + 'dd' : isLight ? '#666' : '#c8c8d8',
                fontSize: 12,
                fontWeight: open ? 700 : 600,
                boxShadow: open ? `0 0 12px ${look.bull}22` : 'none',
              }}
            >
              {tab.id === 'ind' ? <IcoIndicators /> : null}
              {tab.id === 'draw' ? <IcoDraw /> : null}
              {tab.id === 'style' ? <IcoStyle /> : null}
              {tab.id === 'profiles' ? <IcoProfile /> : null}
              <span>{tab.label}</span>
              {tab.active && !open ? (
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: look.bull, flexShrink: 0 }} aria-hidden />
              ) : null}
            </button>
          )
        })}
      </div>

      {/* ── Chart area ───────────────────────────────────────────────── */}
      <div style={{ flex: hasOsc ? '0 0 55%' : 1, position:'relative', minHeight:0 }}>
        {loading ? (
          <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
            <div style={{ width:24, height:24, border:`2px solid ${look.bull}`, borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
          </div>
        ) : error ? (
          <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:10 }}>
            <div style={{ fontSize:11, color:'#555' }}>{error}</div>
            <button onClick={load} style={{ padding:'6px 16px', borderRadius:8, border:`1px solid ${look.grid}`, background:'none', color:'#666', cursor:'pointer', fontSize:11 }}>Reintentar</button>
          </div>
        ) : (
          <LWChart
            candles={candles} indicators={indicators} chartType={chartType} themeKey={themeKey}
            hLines={hLines} tLinesRef={tLinesRef} rectsRef={rectsRef} fibsRef={fibsRef}
            drawTool={drawTool} drawColor={drawColor} indParams={indParams}
            onChartReady={c => { chartRef.current = c }}
            onTLineAdd={(tl) => setTLines((prev) => [...prev, tl])}
            onRectAdd={(r) => setRects((prev) => [...prev, r])}
            onFibAdd={(f) => setFibs((prev) => [...prev, f])}
            preserveViewOnGrow={preserveHistView}
          />
        )}
      </div>

      {/* ── Oscillator panels ────────────────────────────────────────── */}
      {!loading && !error && indicators.has('rsi') && (
        <div style={{ flex:'0 0 18%', borderTop:`1px solid ${look.grid}33`, minHeight:0, display:'flex', flexDirection:'column' }}>
          <div style={{ fontSize:9, color:'#444', padding:'3px 10px', letterSpacing:'0.8px', fontFamily:'ui-monospace,monospace' }}>RSI 14</div>
          <div style={{ flex:1, minHeight:0 }}><RsiPanel candles={candles} look={look} indParams={indParams} /></div>
        </div>
      )}
      {!loading && !error && indicators.has('macd') && (
        <div style={{ flex:'0 0 18%', borderTop:`1px solid ${look.grid}33`, minHeight:0, display:'flex', flexDirection:'column' }}>
          <div style={{ fontSize:9, color:'#444', padding:'3px 10px', letterSpacing:'0.8px', fontFamily:'ui-monospace,monospace' }}>MACD 12/26/9</div>
          <div style={{ flex:1, minHeight:0 }}><MacdPanel candles={candles} look={look} indParams={indParams} /></div>
        </div>
      )}
      {!loading && !error && (['stochrsi','wpr','cci','obv','adx','mfi'] as OscId[]).filter(id => indicators.has(id as IndicatorId)).map(id => (
        <div key={id} style={{ flex:'0 0 18%', borderTop:`1px solid ${look.grid}33`, minHeight:0, display:'flex', flexDirection:'column' }}>
          <div style={{ fontSize:9, color:'#444', padding:'3px 10px', letterSpacing:'0.8px', fontFamily:'ui-monospace,monospace' }}>{OSC_META[id].label}</div>
          <div style={{ flex:1, minHeight:0 }}><OscPanel id={id} candles={candles} look={look} indParams={indParams} /></div>
        </div>
      ))}

      {/* ── Selector período + velas count ────────────────────────────── */}
      <div style={{ padding:'4px 12px 5px', borderTop:`1px solid ${look.grid}22`, flexShrink:0, display:'flex', alignItems:'center', gap:4 }}>
        <span style={{ fontSize:9, color: isLight ? '#aaa' : '#444', letterSpacing:'0.6px', marginRight:2, fontFamily:'ui-monospace,monospace', flexShrink:0 }}>RANGO</span>
        <div style={{ display:'flex', gap:3, overflowX:'auto', flex:1 }}>
          {periodOpts.map(opt => (
            <button key={opt.period} onClick={() => { setPreserveHistView(false); setActivePeriod(opt.period) }} style={{
              flexShrink:0, padding:'3px 10px', borderRadius:6, cursor:'pointer',
              border:`1px solid ${activePeriod===opt.period ? look.bull+'99' : look.grid+'44'}`,
              background: activePeriod===opt.period ? look.bull+'1a' : 'none',
              color: activePeriod===opt.period ? look.bull : isLight ? '#777' : '#555',
              fontSize:10, fontWeight: activePeriod===opt.period ? 700 : 400,
            }}>{opt.label}</button>
          ))}
        </div>
        {candles.length > 0 && <span style={{ fontSize:9, color: isLight ? '#bbb' : '#3a3a3a', fontFamily:'ui-monospace,monospace', flexShrink:0 }}>{candles.length}v</span>}
      </div>

      {/* ── Bottom sheets ────────────────────────────────────────────── */}
      {sheet === 'ind' && (
        <BottomSheet title="Indicadores" onClose={() => setSheet(null)}>
          <IndicatorSheet indicators={indicators} onToggle={toggleInd} look={look} indParams={indParams} onParamChange={updateParam} />
        </BottomSheet>
      )}
      {sheet === 'draw' && (
        <BottomSheet title="Herramientas de dibujo" onClose={() => setSheet(null)}>
          <DrawSheet
            drawTool={drawTool}
            onTool={(t) => {
              setDrawTool(t)
              setSheet(null)
            }}
            drawColor={drawColor}
            onColor={setDrawColor}
            onClearHLines={() => setHLines([])}
            onClearTLines={() => {
              setTLines([])
              setRects([])
              setFibs([])
            }}
          />
        </BottomSheet>
      )}
      {sheet === 'style' && (
        <BottomSheet title="Estilo visual" onClose={() => setSheet(null)}>
          <StyleSheet themeKey={themeKey} onTheme={k => { setThemeKey(k); lsSet('av_theme', k) }}
            chartType={chartType} onChartType={t => { setChartType(t); lsSet('av_ctype', t) }} />
        </BottomSheet>
      )}
      {sheet === 'profiles' && (
        <BottomSheet title="Perfiles guardados" onClose={() => setSheet(null)}>
          <ProfilesSheet profiles={profiles} onSave={saveProfile} onLoad={p => { loadProfile(p); setSheet(null) }} onDelete={deleteProfile} />
        </BottomSheet>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        ::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  )
}

export default function ChartPage() {
  return (
    <Suspense fallback={
      <div style={{ height:'100dvh', background:'#0f0f14', display:'flex', alignItems:'center', justifyContent:'center' }}>
        <div style={{ width:28, height:28, border:'2px solid #c9a84c', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.7s linear infinite' }} />
        <style>{`@keyframes spin { to { transform:rotate(360deg) } }`}</style>
      </div>
    }>
      <ChartPageInner />
    </Suspense>
  )
}
