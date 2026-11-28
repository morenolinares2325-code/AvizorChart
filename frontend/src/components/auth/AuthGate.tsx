"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { LoginModal } from "./LoginModal";
import { useAuth } from "@/context/AuthContext";

function AuthGateInner() {
  const { user, loading } = useAuth();
  const params   = useSearchParams();
  const router   = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    // Abrir si viene ?login=1
    if (params.get("login") === "1" && !user) {
      setOpen(true);
      return;
    }
    // Abrir automáticamente en la homepage si no está logado
    if (pathname === "/" && !user) {
      const timer = setTimeout(() => setOpen(true), 800);
      return () => clearTimeout(timer);
    }
  }, [params, user, loading, pathname]);

  const handleClose = () => {
    setOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("login");
    router.replace(url.pathname + (url.search !== "?" ? url.search : ""));
  };

  return <LoginModal open={open} onClose={handleClose} />;
}

export function AuthGate() {
  return (
    <Suspense fallback={null}>
      <AuthGateInner />
    </Suspense>
  );
}
