interface PageShellProps {
  kicker: string;
  title: string;
  description: string;
}

export function PageShell({ kicker, title, description }: PageShellProps) {
  return (
    <section className="rounded-xl border border-[#6e6ea8]/60 bg-[#3a3a5c] p-8 shadow-terminal">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-400">
        {kicker}
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
        {description}
      </p>
      <p className="mt-8 rounded-lg border border-dashed border-zinc-700 bg-[#2e2e48] px-4 py-3 text-sm text-zinc-500">
        Vista placeholder de Fase 1. El módulo operativo se conectará a la API
        en <code className="font-mono text-zinc-300">http://localhost:8000</code>.
      </p>
    </section>
  );
}
