import { ScreenerElegidosWorkspace } from "@/components/screener/ScreenerElegidosWorkspace";

export default function ScreenerResultadosPage() {
  return (
    <div className="h-full w-full overflow-y-auto bg-transparent pb-6 pl-immersive pr-4 pt-4">
      <div className="pointer-events-auto flex h-[calc(100vh-6.25rem)] min-h-[32rem] flex-col overflow-hidden rounded-xl border border-[#ddd8c4] shadow-sm p-[1px]">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[11px] border border-[#ddd8c4]/80 bg-[var(--panel)]/85 p-4 backdrop-blur-md md:p-6">
          <ScreenerElegidosWorkspace />
        </div>
      </div>
    </div>
  );
}
