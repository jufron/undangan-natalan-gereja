export type GuestTier = "vip" | "reguler";
export type WingSide = "kiri" | "kanan";

export const ROWS_PER_SIDE = 15;
export const COLS_PER_ROW = 10;
export const VIP_MAX_ROW = 2;
export const TOTAL_SEATS = ROWS_PER_SIDE * COLS_PER_ROW * 2; // 300
export const TOTAL_VIP_SEATS = VIP_MAX_ROW * COLS_PER_ROW * 2; // 40
export const TOTAL_REGULAR_SEATS = TOTAL_SEATS - TOTAL_VIP_SEATS; // 260

const SEAT_ID_REGEX = /^(KIRI|KANAN)-(0[1-9]|1[0-5])-(0[1-9]|10)$/;

/**
 * Membaca kategori undangan dari parameter URL (?kategori=vip atau ?vip=1).
 * Default selalu "reguler" jika tidak ada parameter VIP.
 */
export function getGuestTierFromUrl(): GuestTier {
  if (typeof window === "undefined") return "reguler";
  const params = new URLSearchParams(window.location.search);
  const kategori = (params.get("kategori") || "").trim().toLowerCase();
  const vipFlag = (params.get("vip") || "").trim().toLowerCase();
  if (kategori === "vip" || vipFlag === "1" || vipFlag === "true") {
    return "vip";
  }
  return "reguler";
}

export function getSeatTier(row: number): GuestTier {
  return row <= VIP_MAX_ROW ? "vip" : "reguler";
}

export function formatSeatId(side: WingSide, row: number, col: number): string {
  const prefix = side === "kiri" ? "KIRI" : "KANAN";
  const rowStr = String(row).padStart(2, "0");
  const colStr = String(col).padStart(2, "0");
  return `${prefix}-${rowStr}-${colStr}`;
}

export function parseSeatId(seatId: string): {
  id: string;
  side: WingSide;
  row: number;
  col: number;
  tier: GuestTier;
} | null {
  const value = String(seatId || "").trim().toUpperCase();
  const match = SEAT_ID_REGEX.exec(value);
  if (!match) return null;

  const side: WingSide = match[1] === "KIRI" ? "kiri" : "kanan";
  const row = Number(match[2]);
  const col = Number(match[3]);
  return {
    id: value,
    side,
    row,
    col,
    tier: getSeatTier(row),
  };
}

export function formatShortSeatCode(seatId: string): string {
  const parsed = parseSeatId(seatId);
  if (!parsed) return seatId;
  return `B${parsed.row}·${String(parsed.col).padStart(2, "0")}`;
}

export function formatSeatLabel(seatId: string): string {
  const parsed = parseSeatId(seatId);
  if (!parsed) return seatId;
  const sideLabel = parsed.side === "kiri" ? "Sayap Kiri" : "Sayap Kanan";
  return `${sideLabel} · Baris ${parsed.row} · No. ${parsed.col}`;
}

export function isSeatAllowedForTier(seatId: string, tier: GuestTier): boolean {
  const parsed = parseSeatId(seatId);
  if (!parsed) return false;
  return parsed.tier === tier;
}

export function buildInvitationLink(tier: GuestTier): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.origin + window.location.pathname);
  if (tier === "vip") {
    url.searchParams.set("kategori", "vip");
  }
  return url.toString();
}

export function getShortUidCode(uid: string, namaLengkap = ""): string {
  const cleanedUid = String(uid || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  if (cleanedUid.length >= 6) {
    return cleanedUid.slice(0, 6);
  }
  const cleanedName = String(namaLengkap || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .padEnd(6, "X");
  return cleanedName.slice(0, 6);
}

export function buildRegistrationCode(uid: string, namaLengkap = ""): string {
  return `NTL26-${getShortUidCode(uid, namaLengkap)}`;
}
