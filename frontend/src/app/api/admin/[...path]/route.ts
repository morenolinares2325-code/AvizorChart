import { NextRequest, NextResponse } from "next/server";

/** Pruebas IA (Gemini en cascada) pueden tardar; evita 500 del runtime de Next. */
export const maxDuration = 120;

const BACKEND = process.env.AVIZOR_API_URL ?? "http://127.0.0.1:8000";
const PROXY_MS = 120_000;

async function proxyAdmin(req: NextRequest, pathSegs: string[]) {
  const slug = pathSegs.map(encodeURIComponent).join("/");
  const target = `${BACKEND}/api/admin/${slug}${req.nextUrl.search}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROXY_MS);

  try {
    const headers = new Headers();
    const pass = ["content-type", "x-admin-token"];
    for (const k of pass) {
      const v = req.headers.get(k);
      if (v) headers.set(k, v);
    }

    const init: RequestInit = {
      method: req.method,
      headers,
      signal: ctrl.signal,
      cache: "no-store",
    };
    if (req.method !== "GET" && req.method !== "HEAD") {
      init.body = await req.arrayBuffer();
    }

    const res = await fetch(target, init);
    const body = await res.arrayBuffer();
    return new NextResponse(body, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "application/json",
      },
    });
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Tiempo de espera del proxy agotado (90s)"
        : "No se pudo conectar con el backend en :8000";
    return NextResponse.json({ ok: false, error: msg }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}

type Ctx = { params: Promise<{ path: string[] }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxyAdmin(req, path);
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxyAdmin(req, path);
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxyAdmin(req, path);
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxyAdmin(req, path);
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxyAdmin(req, path);
}
