interface PageShellProps {
  kicker: string;
  title: string;
  description: string;
}

export function PageShell({ kicker, title, description }: PageShellProps) {
  return (
    <section className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-8 shadow-terminal">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-400">
        {kicker}
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#2a2418]">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#8a7a60]">
        {description}
      </p>
      <p className="mt-8 rounded-lg border border-dashed border-[#ddd8c4] bg-[var(--background)] px-4 py-3 text-sm text-[#8a7a60]">
        Vista placeholder de Fase 1. El módulo operativo se conectará a la API
        en <code className="font-mono text-[#8a7a60]">http://localhost:8000</code>.
      </p>
    </section>
  );
}
