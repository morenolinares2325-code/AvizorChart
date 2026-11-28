import { apiUrl } from "@/lib/marketApi";

export interface DespachoIAResponse {
  slot: string;
  ticker: string;
  persona_id: string;
  nombre: string;
  rol: string;
  personalidad: string;
  capacidades: string;
  dictamen: string;
  ia_provider?: string | null;
  ia_model?: string | null;
}

export async function fetchDespachoAnalisis(
  ticker: string,
  slot: string,
  timeframe: string,
  resumenEquipo?: {
    david?: string;
    marcus?: string;
    elena?: string;
    arthur?: string;
    sarah?: string;
    viktor?: string;
    adrian?: string;
  },
): Promise<DespachoIAResponse> {
  const url = apiUrl(
    `/api/agentes/${encodeURIComponent(ticker)}/despacho/${encodeURIComponent(slot)}?timeframe=${encodeURIComponent(timeframe)}`,
  );
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      slot === "diana"
        ? {
            david: resumenEquipo?.david ?? "",
            marcus: resumenEquipo?.marcus ?? "",
            elena: resumenEquipo?.elena ?? "",
            arthur: resumenEquipo?.arthur ?? "",
            sarah: resumenEquipo?.sarah ?? "",
            viktor: resumenEquipo?.viktor ?? "",
            adrian: resumenEquipo?.adrian ?? "",
          }
        : {},
    ),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error((detail as { detail?: string }).detail ?? `HTTP ${response.status}`);
  }
  return (await response.json()) as DespachoIAResponse;
}
