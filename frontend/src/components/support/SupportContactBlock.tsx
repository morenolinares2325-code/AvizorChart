import { LifeBuoy, Mail, MessageSquareWarning } from "lucide-react";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/footerContent";
import { CARD_GREY_METAL, TEXT_GOLD_HOVER } from "@/lib/uiClasses";

/** Canales bajo el chat para reportar incidencias. */
export function SupportContactBlock() {
  return (
    <div className={`${CARD_GREY_METAL} grid gap-4 p-4 sm:grid-cols-3 sm:p-5`}>
      <div>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
          <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden />
          Incidencias
        </p>
        <p className="mt-2 text-sm text-[#8a7a60]">
          Describe el fallo en el chat. Si es grave, Maya abre un expediente con referencia para
          revisión humana.
        </p>
      </div>
      <div>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
          <Mail className="h-3.5 w-3.5" aria-hidden />
          Correo
        </p>
        <p className="mt-2 text-sm text-[#8a7a60]">
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="text-accent-400 hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
          <span className="block mt-1 text-xs text-zinc-600">Adjunta capturas o ID de expediente.</span>
        </p>
      </div>
      <div>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
          <LifeBuoy className="h-3.5 w-3.5" aria-hidden />
          Widget
        </p>
        <p className="mt-2 text-sm text-[#8a7a60]">
          Desde el inicio, el botón flotante abre este mismo chat.{" "}
          <Link href="/" className={`text-[#8a7a60] ${TEXT_GOLD_HOVER}`}>
            Volver al inicio
          </Link>
        </p>
      </div>
    </div>
  );
}
