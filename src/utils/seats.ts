export type GuestTier = "vip" | "panitia" | "reguler";
export type SeatSectionId = "d1" | "d2" | "d3" | "d4";
export type LegacyWingSide = "kiri" | "kanan";
export type SeatCellKind = "reguler" | "vip" | "panitia" | "empty";
export type SeatZoneTier = "recommended" | "overflow";

export function normalizeGuestTier(raw: unknown): GuestTier {
  const val = String(raw || "").trim().toLowerCase();
  if (val === "vip") return "vip";
  if (val === "panitia") return "panitia";
  return "reguler";
}

export function isNoSeatTier(tier: unknown): boolean {
  const normalized = normalizeGuestTier(tier);
  return normalized === "vip" || normalized === "panitia";
}

export interface SeatSectionConfig {
  id: SeatSectionId;
  code: "D1" | "D2" | "D3" | "D4";
  label: string;
  positionLabel: string;
  cols: number;
  row12Cols: number;
  row18Cols: number;
  recommendedTotalSeats: number;
  overflowTotalSeats: number;
}

export const RECOMMENDED_MAX_ROW = 12;
export const OVERFLOW_START_ROW = 13;
export const TOTAL_ROWS = 18;

export const SEAT_SECTIONS: readonly SeatSectionConfig[] = [
  {
    id: "d1",
    code: "D1",
    label: "Blok 1",
    positionLabel: "Kiri",
    cols: 7,
    row12Cols: 3,
    row18Cols: 4,
    recommendedTotalSeats: 80, // 11*7 + 3 = 80 Reguler
    overflowTotalSeats: 39, // 5*7 + 4 = 39 Reguler
  },
  {
    id: "d2",
    code: "D2",
    label: "Blok 2",
    positionLabel: "Kiri Tengah",
    cols: 7,
    row12Cols: 0,
    row18Cols: 4,
    recommendedTotalSeats: 77, // 3*7 VIP (21) + 8*7 Reguler (56)
    overflowTotalSeats: 39, // 5*7 + 4 = 39 Reguler
  },
  {
    id: "d3",
    code: "D3",
    label: "Blok 3",
    positionLabel: "Kanan Tengah",
    cols: 6,
    row12Cols: 0,
    row18Cols: 3,
    recommendedTotalSeats: 66, // 3*6 VIP (18) + 8*6 Reguler (48)
    overflowTotalSeats: 33, // 5*6 + 3 = 33 Reguler
  },
  {
    id: "d4",
    code: "D4",
    label: "Blok 4",
    positionLabel: "Kanan Pojok",
    cols: 7,
    row12Cols: 0,
    row18Cols: 4,
    recommendedTotalSeats: 77, // 56 Panitia + 21 Reguler (3 baris penuh di belakang panitia)
    overflowTotalSeats: 39, // 5*7 + 4 = 39 Reguler
  },
] as const;

export const TOTAL_VIP_SEATS = 39; // Blok 2 (21) + Blok 3 (18), Baris 1-3
export const TOTAL_PANITIA_SEATS = 56; // Blok 4 Baris 1-8 (8 * 7 = 56)
export const RECOMMENDED_REGULAR_SEATS = 205; // D1(80) + D2(56) + D3(48) + D4(21)
export const OVERFLOW_REGULAR_SEATS = 150; // Baris 13-18: D1(39) + D2(39) + D3(33) + D4(39)
export const TOTAL_RECOMMENDED_SEATS =
  TOTAL_VIP_SEATS + TOTAL_PANITIA_SEATS + RECOMMENDED_REGULAR_SEATS; // 300
export const TOTAL_REGULAR_SEATS =
  RECOMMENDED_REGULAR_SEATS + OVERFLOW_REGULAR_SEATS; // 355
export const TOTAL_SEATS = TOTAL_RECOMMENDED_SEATS + OVERFLOW_REGULAR_SEATS; // 450

const ACTIVE_SEAT_ID_REGEX = /^D([1-4])-(0[1-9]|1[0-8])-0([1-7])$/;
const HISTORICAL_SEAT_ID_REGEX = /^D([1-4])-(0[1-9]|1[0-9]|20)-0([1-7])$/;
const LEGACY_SEAT_ID_REGEX = /^(KIRI|KANAN)-(0[1-9]|1[0-5])-(0[1-9]|10)$/;

const SECTION_BY_ID: Record<SeatSectionId, SeatSectionConfig> = {
  d1: SEAT_SECTIONS[0],
  d2: SEAT_SECTIONS[1],
  d3: SEAT_SECTIONS[2],
  d4: SEAT_SECTIONS[3],
};

/**
 * Mengembalikan zona kapasitas kursi:
 * - "recommended" (Baris 1-12, 300 kursi yang mendapat konsumsi)
 * - "overflow" (Baris 13-18, 150 kursi tambahan yang terbuka saat 300 kursi penuh)
 */
export function getSeatZoneTier(row: number): SeatZoneTier {
  return row <= RECOMMENDED_MAX_ROW ? "recommended" : "overflow";
}

/**
 * Mengembalikan jenis sel kursi pada denah 4 blok (7 - 7 - 6 - 7) tanpa pilar:
 * - Zona utama: 300 kursi (Baris 1-12) -> 39 VIP + 56 Panitia & Pengisi + 205 Reguler
 * - Zona cadangan: 150 kursi (Baris 13-18)
 */
export function getSeatCellKind(
  sectionId: SeatSectionId,
  row: number,
  col: number
): SeatCellKind {
  const section = SECTION_BY_ID[sectionId];
  if (!section || row < 1 || row > TOTAL_ROWS || col < 1 || col > section.cols) {
    return "empty";
  }

  if (row === 12 && col > section.row12Cols) {
    return "empty";
  }

  if (row === 18 && col > section.row18Cols) {
    return "empty";
  }

  if (sectionId === "d2" || sectionId === "d3") {
    if (row <= 3) return "vip";
    return "reguler";
  }

  if (sectionId === "d4") {
    if (row <= 8) {
      return "panitia";
    }
    return "reguler";
  }

  return "reguler";
}

export const INITIAL_OPEN_REGULER_ROWS = 4;
export const ROW_UNLOCK_STEP = 2;

export function getSectionRegulerRowNumbers(
  sectionId: SeatSectionId,
  zone: SeatZoneTier
): number[] {
  const section = SECTION_BY_ID[sectionId];
  if (!section) return [];

  const startRow = zone === "recommended" ? 1 : OVERFLOW_START_ROW;
  const endRow = zone === "recommended" ? RECOMMENDED_MAX_ROW : TOTAL_ROWS;
  const rows: number[] = [];

  for (let row = startRow; row <= endRow; row += 1) {
    let hasReguler = false;
    for (let col = 1; col <= section.cols; col += 1) {
      if (getSeatCellKind(sectionId, row, col) === "reguler") {
        hasReguler = true;
        break;
      }
    }
    if (hasReguler) {
      rows.push(row);
    }
  }

  return rows;
}

export interface SectionRowUnlockState {
  unlockedRows: Set<number>;
  openRowCount: number;
  totalRegulerRows: number;
  openSeatsCount: number;
  occupiedInOpenCount: number;
  nextUnlockAtCount: number;
  hasLockedRows: boolean;
}

/**
 * Pembukaan baris bertahap dari depan ke belakang per blok:
 * - Membuka maksimal 4 baris reguler terdepan terlebih dahulu.
 * - Setiap keterisian baris yang terbuka mencapai >= 80% (occupied * 5 >= total * 4),
 *   otomatis membuka 2 baris berikutnya hingga seluruh baris di zona tersebut terbuka.
 */
export function getSectionRowUnlockState(
  sectionId: SeatSectionId,
  zone: SeatZoneTier,
  occupiedSeats: ReadonlySet<string> | ReadonlyMap<string, unknown>
): SectionRowUnlockState {
  const section = SECTION_BY_ID[sectionId];
  const rows = getSectionRegulerRowNumbers(sectionId, zone);
  const totalRegulerRows = rows.length;

  if (!section || totalRegulerRows === 0) {
    return {
      unlockedRows: new Set<number>(),
      openRowCount: 0,
      totalRegulerRows: 0,
      openSeatsCount: 0,
      occupiedInOpenCount: 0,
      nextUnlockAtCount: 0,
      hasLockedRows: false,
    };
  }

  const countOpenStats = (count: number) => {
    let openSeatsCount = 0;
    let occupiedInOpenCount = 0;
    for (let i = 0; i < count; i += 1) {
      const row = rows[i];
      for (let col = 1; col <= section.cols; col += 1) {
        if (getSeatCellKind(sectionId, row, col) !== "reguler") continue;
        openSeatsCount += 1;
        const seatId = formatSeatId(sectionId, row, col);
        if (occupiedSeats.has(seatId)) {
          occupiedInOpenCount += 1;
        }
      }
    }
    return { openSeatsCount, occupiedInOpenCount };
  };

  let openRowCount = Math.min(INITIAL_OPEN_REGULER_ROWS, totalRegulerRows);
  let stats = countOpenStats(openRowCount);

  while (
    openRowCount < totalRegulerRows &&
    stats.openSeatsCount > 0 &&
    stats.occupiedInOpenCount * 5 >= stats.openSeatsCount * 4
  ) {
    openRowCount = Math.min(totalRegulerRows, openRowCount + ROW_UNLOCK_STEP);
    stats = countOpenStats(openRowCount);
  }

  return {
    unlockedRows: new Set(rows.slice(0, openRowCount)),
    openRowCount,
    totalRegulerRows,
    openSeatsCount: stats.openSeatsCount,
    occupiedInOpenCount: stats.occupiedInOpenCount,
    nextUnlockAtCount: Math.ceil((stats.openSeatsCount * 4) / 5),
    hasLockedRows: openRowCount < totalRegulerRows,
  };
}

/**
 * Membaca kategori undangan dari parameter URL (?kategori=vip / ?vip=1 atau ?kategori=panitia).
 * Default selalu "reguler" jika tidak ada parameter khusus.
 * Catatan: ?panitia=1 dipakai khusus untuk membuka Panel Admin Panitia.
 */
export function getGuestTierFromUrl(): GuestTier {
  if (typeof window === "undefined") return "reguler";
  const params = new URLSearchParams(window.location.search);
  const kategori = (params.get("kategori") || "").trim().toLowerCase();
  const vipFlag = (params.get("vip") || "").trim().toLowerCase();
  if (kategori === "vip" || vipFlag === "1" || vipFlag === "true") {
    return "vip";
  }
  if (kategori === "panitia") {
    return "panitia";
  }
  return "reguler";
}

export function formatSeatId(
  sectionId: SeatSectionId,
  row: number,
  col: number
): string {
  const section = SECTION_BY_ID[sectionId];
  const code = section ? section.code : "D1";
  const rowStr = String(row).padStart(2, "0");
  const colStr = String(col).padStart(2, "0");
  return `${code}-${rowStr}-${colStr}`;
}

export function parseSeatId(
  seatId: string,
  options?: { allowHistorical?: boolean }
): {
  id: string;
  side: SeatSectionId | LegacyWingSide;
  row: number;
  col: number;
  tier: GuestTier;
  isLegacy?: boolean;
} | null {
  const value = String(seatId || "").trim().toUpperCase();

  const matchActive = ACTIVE_SEAT_ID_REGEX.exec(value);
  if (matchActive) {
    const sectionNum = matchActive[1];
    const side = `d${sectionNum}` as SeatSectionId;
    const row = Number(matchActive[2]);
    const col = Number(matchActive[3]);
    const section = SECTION_BY_ID[side];
    const kind = getSeatCellKind(side, row, col);

    if (kind === "empty" || kind === "panitia") {
      if (options?.allowHistorical && section && col <= section.cols && row <= TOTAL_ROWS) {
        return {
          id: value,
          side,
          row,
          col,
          tier: "reguler",
          isLegacy: true,
        };
      }
      return null;
    }

    return {
      id: value,
      side,
      row,
      col,
      tier: kind === "vip" ? "vip" : "reguler",
    };
  }

  if (options?.allowHistorical) {
    const matchHistorical = HISTORICAL_SEAT_ID_REGEX.exec(value);
    if (matchHistorical) {
      const sectionNum = matchHistorical[1];
      const side = `d${sectionNum}` as SeatSectionId;
      const row = Number(matchHistorical[2]);
      const col = Number(matchHistorical[3]);
      const section = SECTION_BY_ID[side];
      if (section && col <= section.cols) {
        return {
          id: value,
          side,
          row,
          col,
          tier: "reguler",
          isLegacy: true,
        };
      }
    }
  }

  // Dukungan tampilan baca untuk data kursi format lama (KIRI/KANAN)
  const matchLegacy = LEGACY_SEAT_ID_REGEX.exec(value);
  if (matchLegacy) {
    const side: LegacyWingSide = matchLegacy[1] === "KIRI" ? "kiri" : "kanan";
    const row = Number(matchLegacy[2]);
    const col = Number(matchLegacy[3]);
    return {
      id: value,
      side,
      row,
      col,
      tier: row <= 2 ? "vip" : "reguler",
      isLegacy: true,
    };
  }

  return null;
}

export function formatShortSeatCode(seatId: string): string {
  const parsed = parseSeatId(seatId, { allowHistorical: true });
  if (!parsed) return seatId;
  if (parsed.isLegacy && (parsed.side === "kiri" || parsed.side === "kanan")) {
    return `B${parsed.row}·${String(parsed.col).padStart(2, "0")}`;
  }
  return `B${parsed.row}·${parsed.col}`;
}

export function formatSeatLabel(seatId: string): string {
  const parsed = parseSeatId(seatId, { allowHistorical: true });
  if (!parsed) return seatId;
  if (parsed.side === "kiri" || parsed.side === "kanan") {
    const sideLabel = parsed.side === "kiri" ? "Sayap Kiri" : "Sayap Kanan";
    return `${sideLabel} · Baris ${parsed.row} · Kursi ${parsed.col}`;
  }
  const section = SECTION_BY_ID[parsed.side as SeatSectionId];
  const sectionLabel = section
    ? section.label
    : String(parsed.side)
        .toUpperCase()
        .replace(/^D([1-4])$/, "Blok $1");
  return `${sectionLabel} · Baris ${parsed.row} · Kursi ${parsed.col}`;
}

export function isSeatAllowedForTier(seatId: string, tier: GuestTier): boolean {
  if (isNoSeatTier(tier)) return false;
  const parsed = parseSeatId(seatId);
  if (!parsed || parsed.isLegacy) return false;
  return parsed.tier === "reguler";
}

export function buildInvitationLink(tier: GuestTier): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.origin + window.location.pathname);
  if (tier === "vip" || tier === "panitia") {
    url.searchParams.set("kategori", tier);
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
