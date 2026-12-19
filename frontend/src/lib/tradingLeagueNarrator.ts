import type { ArenaParticipant } from "@/lib/tradingLeagueTypes";
import type { OrderSide } from "@/lib/replayEngine";

export type NarratorTone = "neutral" | "hype" | "warning";

export interface NarratorCall {
  text: string;
  tone: NarratorTone;
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

function displayName(name: string, isYou?: boolean): string {
  return isYou ? "TÚ" : name;
}

export function callWelcome(tournamentTitle: string, ticker: string, interval: string): NarratorCall {
  return {
    tone: "hype",
    text: pick([
      `¡ARRANCA ${tournamentTitle.toUpperCase()}! ${ticker} en ${interval} — silencio en la sala… ¡y a operar!`,
      `¡Bienvenidos a la arena! Hoy se pelea en ${ticker} (${interval}). ¡Que suene el pitido inicial!`,
      `¡Encendemos los motores de ${tournamentTitle}! Gráfico en ${ticker} · ${interval}. ¡Démosle caña!`,
    ]),
  };
}

export function callUserEntry(side: OrderSide, ticker: string, price: number, size: number): NarratorCall {
  if (side === "buy") {
    return {
      tone: "hype",
      text: pick([
        `¡TÚ DISPARAS AL LONG en ${ticker}! ${size} títulos @ ${price.toFixed(2)} — la grada se levanta.`,
        `¡Entrada alcista de TÚ! Se lanza al mercado en ${price.toFixed(2)} — ¡puro coraje!`,
        `¡BOOOOM! TÚ compra ${ticker} como si fuera el último segundo del partido.`,
      ]),
    };
  }
  return {
    tone: "hype",
    text: pick([
      `¡TÚ se tira al SHORT en ${ticker}! Venta agresiva @ ${price.toFixed(2)} — ojo el ambiente tenso.`,
      `¡Entrada bajista de TÚ! ${size} en juego en ${price.toFixed(2)} — el público contiene la respiración.`,
      `¡TÚ vende ${ticker}! Apuesta bajista en ${price.toFixed(2)} — esto es deporte de contacto.`,
    ]),
  };
}

export function callUserExit(pnl: number, side: OrderSide): NarratorCall {
  if (pnl >= 0) {
    return {
      tone: "hype",
      text: pick([
        `¡TÚ CIERRA y la grada explota! +${pnl.toFixed(0)} USD en el bolsillo — ¡qué cierre de jugada!`,
        `¡SALE TÚ del ${side.toUpperCase()} con beneficio! +${pnl.toFixed(0)} — el marcador te sonríe.`,
        `¡Final feliz para TÚ! Cierra en verde (+${pnl.toFixed(0)}) — el comentarista pide replay.`,
      ]),
    };
  }
  return {
    tone: "warning",
    text: pick([
      `¡TÚ se va del ${side.toUpperCase()}… y el silbato suena amargo: ${pnl.toFixed(0)} USD. ¡A remontar!`,
      `Cierre en rojo para TÚ (${pnl.toFixed(0)}). La afición no lo abandona — ¡siguiente jugada!`,
      `¡Ups! TÚ cierra con -${Math.abs(pnl).toFixed(0)}. El banquillo pide calma y otra oportunidad.`,
    ]),
  };
}

export function callBotEntry(botName: string, side: OrderSide, ticker: string): NarratorCall {
  const who = displayName(botName);
  if (side === "buy") {
    return {
      tone: "neutral",
      text: pick([
        `¡${who} entra LONG en ${ticker}! Los bots no perdonan — presión compradora en la pista.`,
        `${who} dispara al alza. ¡Otro rival suma posición alcista!`,
        `¡Mira a ${who}! Se cuela al long — la competencia se pone seria.`,
      ]),
    };
  }
  return {
    tone: "neutral",
    text: pick([
      `¡${who} vende fuerte! Short activado en ${ticker} — el ritmo sube un nivel.`,
      `${who} apuesta a la baja. ¡Golpe de efecto en el order flow simulado!`,
      `¡${who} se va al short! Los rivales no dejan respirar al mercado.`,
    ]),
  };
}

function leaderCall(leader: ArenaParticipant): NarratorCall {
  const who = displayName(leader.name, leader.isYou);
  return {
    tone: "hype",
    text: pick([
      `¡${who} MANDA en el marcador! Lidera el torneo — la grada corea su nombre.`,
      `¡Arriba del todo ${who}! PnL ${leader.pnlPct >= 0 ? "+" : ""}${leader.pnlPct.toFixed(1)}% — dominio total.`,
      `¡${who} en el trono del leaderboard! Nadie le quita el foco ahora mismo.`,
    ]),
  };
}

export function callFromRankDelta(prev: ArenaParticipant[], next: ArenaParticipant[]): NarratorCall | null {
  const prevLeader = prev[0];
  const nextLeader = next[0];
  if (prevLeader && nextLeader && prevLeader.id !== nextLeader.id) {
    return {
      tone: "hype",
      text: pick([
        `¡CAMBIO DE LIDERAZGO! ${displayName(nextLeader.name, nextLeader.isYou)} ROBA el #1 a ${displayName(prevLeader.name, prevLeader.isYou)} — ¡locura en la arena!`,
        `¡Nuevo rey del torneo: ${displayName(nextLeader.name, nextLeader.isYou)}! ${displayName(prevLeader.name, prevLeader.isYou)} cede el trono.`,
        `¡Qué giros! ${displayName(nextLeader.name, nextLeader.isYou)} adelanta a ${displayName(prevLeader.name, prevLeader.isYou)} y PUNTA la clasificación.`,
      ]),
    };
  }

  const youPrev = prev.find((p) => p.isYou);
  const youNext = next.find((p) => p.isYou);
  if (youPrev && youNext && youPrev.rank !== youNext.rank) {
    if (youNext.rank < youPrev.rank) {
      return {
        tone: "hype",
        text: pick([
          `¡TÚ SUBES al puesto #${youNext.rank}! La afición corea — ¡huele a podio!`,
          `¡Remontada de TÚ! Salta al #${youNext.rank} — esto es deporte puro.`,
          `¡TÚ escala posiciones! Ahora #${youNext.rank} — el rival lo nota en el cuello.`,
        ]),
      };
    }
    return {
      tone: "warning",
      text: pick([
        `¡TÚ cae al #${youNext.rank}! Los bots aprietan — hay que responder en la pista.`,
        `Bajón en el marcador para TÚ: puesto #${youNext.rank}. ¡A por la siguiente jugada!`,
        `¡TÚ pierde terreno! Ahora #${youNext.rank} — el estadio pide reacción.`,
      ]),
    };
  }

  for (const after of next) {
    if (after.isYou) continue;
    const before = prev.find((p) => p.id === after.id);
    if (!before || before.rank <= after.rank) continue;
    if (Math.random() > 0.35) continue;
    return {
      tone: "neutral",
      text: pick([
        `¡${after.name} se mete en el TOP ${after.rank}! Operación tras operación, sube como la espuma.`,
        `${after.name} aprieta el acelerador — ya es #${after.rank} en la tabla.`,
        `¡Ojo a ${after.name}! Recorta distancias y firma el puesto #${after.rank}.`,
      ]),
    };
  }

  if (nextLeader && Math.random() < 0.12) {
    return leaderCall(nextLeader);
  }

  return null;
}
