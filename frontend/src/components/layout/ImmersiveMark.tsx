"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function ImmersiveMark() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  return createPortal(
    <Link
      href="/"
      prefetch
      className="fixed left-0 top-0 z-[9999] flex h-[52px] w-12 items-center justify-center bg-[#050508]/80 hover:bg-[#050508]"
      aria-label="Volver al menú principal"
      title="Inicio"
    >
      <Image
        src="/brand/avizor-mark.png?v=3"
        alt=""
        width={28}
        height={32}
        priority
        className="pointer-events-none h-8 w-auto object-contain brightness-0 invert opacity-95 hover:opacity-100"
      />
    </Link>,
    document.body,
  );
}
