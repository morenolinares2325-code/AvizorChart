"use client";

import { ExternalLink, Radio } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  WORLD_TV_CHANNELS,
  WORLD_TV_VISIBLE_COUNT,
  channelFlag,
  worldTvChannel,
  type WorldTvChannelId,
} from "@/components/news/worldTvChannels";
import { resolveLiveVideo, worldTvEmbedSrc, type TvResolveResult } from "@/lib/tvEngine";
import { IFRAME_ALLOW } from "@/components/news/newsTheme";
import { NEWS_GALLETA, NEWS_PANEL, NEWS_TELEX_CARD } from "@/components/news/newsUi";

interface WorldTvPlayerProps {
  channelId: WorldTvChannelId;
  onChannel: (id: WorldTvChannelId) => void;
  detached?: boolean;
  onDetach?: () => void;
}

/** Cada cuanto se repasa la salud de toda la parrilla (ms). El backend ya
 * cachea cada canal 30 min, asi que repetir mas a menudo no gasta cuota de
 * mas en los que ya tenian cache valida - solo rescata antes los que se
 * quedaron sin señal entretanto. */
const HEALTH_RECHECK_MS = 6 * 60 * 1000;

function isHealthy(result: TvResolveResult | null | undefined): boolean {
  return Boolean(result?.videoId);
}

/**
 * Comprueba la señal real de TODAS las emisoras candidatas (TV_CHANNELS) y
 * se queda solo con las primeras WORLD_TV_VISIBLE_COUNT que de verdad
 * resuelven a un video (en directo o reciente). Como el array ya viene
 * ordenado de "cadena fiable 24h" a "creador individual", recorrerlo en
 * orden y saltar las que no respondan logra justo el efecto pedido: las
 * plazas principales se quedan fijas mientras den señal, y en cuanto una
 * falla entra automaticamente la siguiente de la reserva a ocupar su hueco -
 * sin huecos en blanco en la rejilla.
 */
function useWorldTvLineup() {
  const [resolved, setResolved] = useState<Map<string, TvResolveResult>>(new Map());
  const [ready, setReady] = useState(false);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    let timer: number | undefined;

    async function sweep() {
      const entries = await Promise.all(
        WORLD_TV_CHANNELS.map(async (channel) => {
          try {
            const result = await resolveLiveVideo(channel);
            return [channel.id, result] as const;
          } catch {
            return [channel.id, null] as const;
          }
        }),
      );
      if (!aliveRef.current) {
        return;
      }
      const next = new Map<string, TvResolveResult>();
      for (const [id, result] of entries) {
        if (result) {
          next.set(id, result);
        }
      }
      setResolved(next);
      setReady(true);
      timer = window.setTimeout(() => void sweep(), HEALTH_RECHECK_MS);
    }

    void sweep();
    return () => {
      aliveRef.current = false;
      if (timer) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const lineup = useMemo(() => {
    const healthy = WORLD_TV_CHANNELS.filter((channel) => isHealthy(resolved.get(channel.id)));
    return healthy.slice(0, WORLD_TV_VISIBLE_COUNT);
  }, [resolved]);

  return { lineup, resolved, ready };
}

export const WorldTvPlayer = memo(function WorldTvPlayer({
  detached = false,
  onDetach,
}: WorldTvPlayerProps) {
  const { lineup, resolved, ready } = useWorldTvLineup();

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-transparent">
      <header className={`${NEWS_PANEL} mb-2 flex shrink-0 items-center justify-between gap-2 px-3 py-2`}>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a5a12]">
            <Radio className="h-3.5 w-3.5 shrink-0" />
            TV Global Trading
          </p>
          <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">
            {ready
              ? `${lineup.length} de ${WORLD_TV_CHANNELS.length} emisoras con señal`
              : `comprobando ${WORLD_TV_CHANNELS.length} emisoras…`}{" "}
            · autoplay
          </p>
        </div>
        {onDetach ? (
          <button
            type="button"
            onClick={onDetach}
            title="Desanclar a ventana flotante"
            className={`${NEWS_GALLETA} inline-flex h-8 items-center gap-1 px-2 font-mono text-[10px] text-[#6b4a12]`}
          >
            <ExternalLink className="h-3 w-3" />
            Pop-out
          </button>
        ) : null}
      </header>

      {detached ? (
        <div className={`${NEWS_PANEL} flex min-h-0 flex-1 items-center justify-center px-4 text-center`}>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-500">
            Señal desanclada en ventana flotante
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {!ready
              ? Array.from({ length: WORLD_TV_VISIBLE_COUNT }).map((_, idx) => <TvStationSkeleton key={idx} />)
              : lineup.map((item) => (
                  <TvStationCard key={item.id} channelId={item.id} resolved={resolved.get(item.id) ?? null} />
                ))}
          </div>
        </div>
      )}
    </div>
  );
});

function TvStationSkeleton() {
  return (
    <article className={`${NEWS_TELEX_CARD} overflow-hidden`}>
      <div className="relative aspect-video overflow-hidden bg-black">
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <p className="rounded border border-[#38384a] bg-black px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
            Sintonizando…
          </p>
        </div>
      </div>
      <div className="border-t border-[#ddd8c4]/70 bg-[var(--panel)]/95 px-2.5 py-2">
        <div className="h-[14px] w-24 animate-pulse rounded bg-[#ddd8c4]/60" />
      </div>
    </article>
  );
}

const TvStationCard = memo(function TvStationCard({
  channelId,
  resolved,
}: {
  channelId: string;
  resolved?: TvResolveResult | null;
}) {
  const channel = worldTvChannel(channelId);
  const [src, setSrc] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const lockedSrc = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;

    function apply(result: TvResolveResult) {
      if (!alive || lockedSrc.current) {
        return;
      }
      const next = worldTvEmbedSrc(channel, result, { muted: true, chrome: false });
      if (!next) {
        return;
      }
      lockedSrc.current = next;
      setSrc(next);
      setLive(Boolean(result.isLive || result.source === "live"));
    }

    if (resolved) {
      apply(resolved);
    } else {
      void resolveLiveVideo(channel).then(apply);
    }
    return () => {
      alive = false;
    };
  }, [channel, resolved]);

  return (
    <article className={`${NEWS_TELEX_CARD} overflow-hidden`}>
      <div className="relative aspect-video overflow-hidden bg-black">
        {src ? (
          <FrozenYouTubeFrame src={src} title={channel.title} />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <p className="rounded border border-[#38384a] bg-black px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              Sintonizando…
            </p>
          </div>
        )}
      </div>
      <div className="border-t border-[#ddd8c4]/70 bg-[var(--panel)]/95 px-2.5 py-2">
        <div className="flex items-center gap-1.5">
          <span className="text-sm leading-none">{channelFlag(channel)}</span>
          <span className="min-w-0 truncate text-[12px] font-medium text-[#2a2418]">{channel.label}</span>
          {live ? (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border border-red-500/45 bg-black px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-[0.14em] text-red-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
              EN VIVO
            </span>
          ) : null}
        </div>
        {channel.format ? (
          <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-wide text-zinc-500">{channel.format}</p>
        ) : null}
      </div>
    </article>
  );
});

const FrozenYouTubeFrame = memo(
  function FrozenYouTubeFrame({ src, title }: { src: string; title: string }) {
    const hostRef = useRef<HTMLDivElement>(null);
    const mounted = useRef(false);

    useEffect(() => {
      const host = hostRef.current;
      if (!host || mounted.current) {
        return;
      }
      mounted.current = true;
      const iframe = document.createElement("iframe");
      iframe.src = src;
      iframe.title = title;
      iframe.allow = IFRAME_ALLOW;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.allowFullscreen = true;
      iframe.setAttribute("class", "absolute inset-0 h-full w-full border-0");
      host.appendChild(iframe);
    }, [src, title]);

    return <div ref={hostRef} className="absolute inset-0" />;
  },
  () => true,
);
