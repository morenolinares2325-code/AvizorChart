/** Perfil de jugador simulado (paper league · nombres ficticios). */
export type LeagueGender = "f" | "m" | "nb";

export interface LeaguePlayerSeed {
  trader: string;
  country: string;
  gender: LeagueGender;
}

export function countryFlag(iso2: string): string {
  const code = iso2.toUpperCase();
  if (code.length !== 2) return "🌐";
  const A = 0x1f1e6;
  return String.fromCodePoint(
    ...[...code].map((c) => A + (c.charCodeAt(0) - 65)),
  );
}

export function traderInitial(name: string): string {
  const base = name.replace(/^@/, "").trim();
  return (base[0] ?? "?").toUpperCase();
}

/** Roster global para rellenar torneos (mezcla de regiones y géneros). */
export const GLOBAL_LEAGUE_ROSTER: LeaguePlayerSeed[] = [
  { trader: "Yuki Tanaka", country: "JP", gender: "m" },
  { trader: "Sofía Martínez", country: "ES", gender: "f" },
  { trader: "James O'Connor", country: "IE", gender: "m" },
  { trader: "Amara Okonkwo", country: "NG", gender: "f" },
  { trader: "Marco Rossi", country: "IT", gender: "m" },
  { trader: "Lin Wei", country: "SG", gender: "f" },
  { trader: "Erik Hansen", country: "DK", gender: "m" },
  { trader: "Priya Sharma", country: "IN", gender: "f" },
  { trader: "Lucas Ferreira", country: "BR", gender: "m" },
  { trader: "Chloé Dubois", country: "FR", gender: "f" },
  { trader: "Omar Al-Hassan", country: "AE", gender: "m" },
  { trader: "Emma Johansson", country: "SE", gender: "f" },
  { trader: "Diego Morales", country: "MX", gender: "m" },
  { trader: "Hana Park", country: "KR", gender: "f" },
  { trader: "Alex Rivera", country: "US", gender: "nb" },
  { trader: "Fatima Benali", country: "MA", gender: "f" },
  { trader: "Chen Liang", country: "CN", gender: "m" },
  { trader: "Isabelle Costa", country: "PT", gender: "f" },
  { trader: "Kofi Mensah", country: "GH", gender: "m" },
  { trader: "Natália Kowalska", country: "PL", gender: "f" },
  { trader: "Marcus Whitfield", country: "US", gender: "m" },
  { trader: "Olivia Bennett", country: "AU", gender: "f" },
  { trader: "Thabo Molefe", country: "ZA", gender: "m" },
  { trader: "Rafael Souza", country: "BR", gender: "m" },
  { trader: "Mei-Ling Chan", country: "HK", gender: "f" },
  { trader: "Ahmed El-Rashid", country: "AE", gender: "m" },
  { trader: "Viktor Novák", country: "CZ", gender: "m" },
  { trader: "Grace Nakamura", country: "JP", gender: "f" },
  { trader: "Santiago Iglesias", country: "ES", gender: "m" },
  { trader: "Aisha Mwangi", country: "KE", gender: "f" },
  { trader: "Noah Tremblay", country: "CA", gender: "m" },
  { trader: "Ingrid Larsson", country: "NO", gender: "f" },
  { trader: "Kwame Asante", country: "GH", gender: "m" },
  { trader: "Elena Volkov", country: "RU", gender: "f" },
  { trader: "Javier Prado", country: "PE", gender: "m" },
  { trader: "Hannah Müller", country: "DE", gender: "f" },
  { trader: "Liam O'Brien", country: "IE", gender: "m" },
  { trader: "Zara Khan", country: "PK", gender: "f" },
  { trader: "Tomás Ribeiro", country: "PT", gender: "m" },
];
