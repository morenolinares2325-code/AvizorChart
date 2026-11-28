export default function GraficoLoading() {
  return (
    <div className="flex h-[calc(100vh-4.5rem)] w-full flex-col bg-[#2e2e48]">
      {/* Toolbar skeleton */}
      <div className="flex h-10 items-center gap-2 border-b border-white/5 px-4">
        <div className="h-5 w-24 animate-pulse rounded bg-white/10" />
        <div className="h-5 w-16 animate-pulse rounded bg-white/10" />
        <div className="ml-auto h-5 w-20 animate-pulse rounded bg-white/10" />
      </div>
      {/* Chart area skeleton */}
      <div className="relative flex-1 overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div
              className="h-10 w-10 animate-spin rounded-full border-2 border-white/10"
              style={{ borderTopColor: "#d4af5a" }}
            />
            <span className="font-mono text-xs text-zinc-500">Cargando Mega Gráfico…</span>
          </div>
        </div>
        {/* Fake candles */}
        <div className="absolute bottom-8 left-4 right-4 flex h-48 items-end gap-0.5 opacity-10">
          {Array.from({ length: 60 }, (_, i) => (
            <div
              key={i}
              className="flex-1 animate-pulse rounded-sm bg-amber-400"
              style={{ height: `${20 + Math.sin(i * 0.4) * 15 + (i % 7) * 4}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
