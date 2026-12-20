"use client";
/**
 * WelcomeBanner — aparece en el header cuando el usuario está logado.
 * Muestra foto, nombre, rol y botón de logout.
 */
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";

const ROLE_LABELS: Record<string, { label: string; color: string }> = {
  admin:     { label: "Admin",     color: "text-red-400 bg-red-500/10 border-red-500/30" },
  embajador: { label: "Embajador", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" },
  usuario:   { label: "Pro",       color: "text-violet-400 bg-violet-500/10 border-violet-500/30" },
};

export function WelcomeBanner() {
  const { user, role, subscribed, logout } = useAuth();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null;

  const roleInfo = ROLE_LABELS[role ?? "usuario"] ?? ROLE_LABELS.usuario;
  const initials = user.nombre
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    router.push("/");
  };

  return (
    <div className="relative">
      <button
        onClick={() => setMenuOpen((p) => !p)}
        className="flex items-center gap-2.5 rounded-xl px-3 py-2 transition-all border border-[#f0d060] hover:brightness-110"
        style={{
          background: "linear-gradient(180deg, #c9a84c 0%, #f0d060 18%, #b8860b 38%, #e8c040 52%, #9a6f08 68%, #d4a830 82%, #8a5e06 100%)",
          boxShadow: "inset 0 1px 0 rgba(255,240,140,0.6), inset 0 -1px 0 rgba(80,40,0,0.8), 0 0 12px rgba(184,134,11,0.45), 0 2px 6px rgba(0,0,0,0.5)",
          position: "relative",
          overflow: "hidden"
        }}
      >
        {/* Textura rayas metálicas */}
        <span aria-hidden style={{
          position:"absolute",inset:0,borderRadius:"inherit",pointerEvents:"none",
          background:"repeating-linear-gradient(100deg, transparent 0px, transparent 3px, rgba(255,255,200,0.07) 3px, rgba(255,255,200,0.07) 4px, transparent 4px, transparent 7px, rgba(0,0,0,0.08) 7px, rgba(0,0,0,0.08) 8px)",
          mixBlendMode:"overlay"
        }}/>
        {/* Avatar */}
        <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-violet-700 flex items-center justify-center text-xs font-bold text-white">
          {user.foto_url ? (
            <img src={user.foto_url} alt={user.nombre} className="w-full h-full object-cover" />
          ) : (
            initials
          )}
        </div>

        {/* Info */}
        <div className="hidden sm:flex flex-col items-start leading-tight">
          <span className="text-xs font-semibold" style={{color:"#1a0f00",textShadow:"0 1px 0 rgba(255,220,80,0.4)"}}>{user.nombre}</span>
          {role === "admin" ? (
            <span
              role="button"
              title="Ir al panel de administración"
              onClick={(e) => { e.stopPropagation(); setMenuOpen(false); router.push("/admin"); }}
              className="text-[10px] border rounded px-1.5 py-0.5 font-medium underline decoration-dotted underline-offset-2 hover:brightness-110"
              style={{color:"#1a0f00", borderColor:"rgba(80,40,0,0.5)", background:"rgba(0,0,0,0.2)"}}
            >
              {roleInfo.label}
            </span>
          ) : (
            <span className="text-[10px] border rounded px-1.5 py-0.5 font-medium" style={{color:"#1a0f00", borderColor:"rgba(80,40,0,0.5)", background:"rgba(0,0,0,0.2)"}}>
              {roleInfo.label}
            </span>
          )}
        </div>

        {/* Chevron */}
        <svg className={`w-3.5 h-3.5 transition-transform ${menuOpen ? "rotate-180" : ""}`} style={{color:"rgba(30,15,0,0.7)"}} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown */}
      {menuOpen && (
        <div className="absolute right-0 top-full mt-2 w-56 bg-[var(--background)] border border-[#2a2a4e] rounded-xl shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-[#2a2a4e]">
            <p className="text-sm font-semibold text-white">{user.nombre}</p>
            <p className="text-xs text-zinc-500">{user.email}</p>
            {!subscribed && role === "usuario" && (
              <button
                onClick={() => { router.push("/suscripcion"); setMenuOpen(false); }}
                className="mt-2 w-full text-xs bg-violet-600 hover:bg-violet-500 text-white rounded-lg py-1.5 font-medium transition-colors"
              >
                Activar suscripción
              </button>
            )}
          </div>

          {/* Items */}
          <div className="py-1">
            <MenuItem icon="👤" label="Mi perfil" onClick={() => { router.push("/perfil"); setMenuOpen(false); }} />
            {(role === "admin" || role === "embajador") && (
              <MenuItem icon="🔗" label="Mis códigos" onClick={() => { router.push("/perfil?tab=codigos"); setMenuOpen(false); }} />
            )}
            <MenuItem icon="💳" label="Suscripción" onClick={() => { router.push("/suscripcion"); setMenuOpen(false); }} />
          </div>

          {/* Logout */}
          <div className="border-t border-[#2a2a4e] py-1">
            <MenuItem icon="🚪" label="Cerrar sesión" onClick={handleLogout} danger />
          </div>
        </div>
      )}

      {/* Overlay para cerrar el menú */}
      {menuOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
      )}
    </div>
  );
}

function MenuItem({
  icon, label, onClick, danger,
}: {
  icon: string; label: string; onClick: () => void; danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-white/5 ${
        danger ? "text-red-400 hover:text-red-300" : "text-[#8a7a60] hover:text-white"
      }`}
    >
      <span className="text-base">{icon}</span>
      {label}
    </button>
  );
}
