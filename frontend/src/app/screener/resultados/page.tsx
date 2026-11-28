import { ScreenerElegidosWorkspace } from "@/components/screener/ScreenerElegidosWorkspace";

export default function ScreenerResultadosPage() {
  return (
    <div className="h-full w-full overflow-y-auto bg-transparent pb-6 pl-immersive pr-4 pt-4">
      <div className="pointer-events-auto flex h-[calc(100vh-6.25rem)] min-h-[32rem] flex-col overflow-hidden rounded-xl bg-gradient-to-br from-zinc-600/30 via-zinc-800 to-zinc-950 p-[1px] shadow-terminal">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[11px] border border-zinc-800/80 bg-[#2e2e48]/85 p-4 backdrop-blur-md md:p-6">
          <ScreenerElegidosWorkspace />
        </div>
      </div>
    </div>
  );
}
