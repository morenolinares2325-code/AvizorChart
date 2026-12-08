export default function ScreenerLoading() {
  return (
    <div className="flex h-[calc(100vh-4.5rem)] w-full overflow-hidden bg-[var(--background)]">
      {/* Sidebar skeleton */}
      <div className="hidden w-72 shrink-0 flex-col gap-3 border-r border-white/5 p-4 md:flex">
        <div className="h-8 w-full animate-pulse rounded-lg bg-white/10" />
        <div className="h-5 w-3/4 animate-pulse rounded bg-white/10" />
        <div className="h-5 w-1/2 animate-pulse rounded bg-white/10" />
        <div className="mt-2 h-5 w-2/3 animate-pulse rounded bg-white/10" />
        <div className="h-5 w-1/2 animate-pulse rounded bg-white/10" />
      </div>
      {/* Results skeleton */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="mb-2 flex items-center gap-2">
          <div className="h-8 w-32 animate-pulse rounded-lg bg-white/10" />
          <div className="ml-auto h-8 w-24 animate-pulse rounded-lg bg-amber-500/10" />
        </div>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex h-10 items-center gap-3 rounded-lg bg-white/5 px-3">
            <div className="h-4 w-16 animate-pulse rounded bg-white/10" />
            <div className="h-4 w-24 animate-pulse rounded bg-white/10" />
            <div className="ml-auto h-4 w-12 animate-pulse rounded bg-white/10" />
          </div>
        ))}
      </div>
    </div>
  );
}
