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
  block: 1 | 2 | 3 | 4;
  code: "B1" | "B2" | "B3" | "B4";
  legacyCode: "D1" | "D2" | "D3" | "D4";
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
    block: 1,
    code: "B1",
    legacyCode: "D1",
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
    block: 2,
    code: "B2",
    legacyCode: "D2",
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
    block: 3,
    code: "B3",
    legacyCode: "D3",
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
    block: 4,
    code: "B4",
    legacyCode: "D4",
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
export const RECOMMENDED_REGULAR_SEATS = 205; // B1(80) + B2(56) + B3(48) + B4(21)
export const OVERFLOW_REGULAR_SEATS = 150; // Baris 13-18: B1(39) + B2(39) + B3(33) + B4(39)
export const TOTAL_RECOMMENDED_SEATS =
  TOTAL_VIP_SEATS + TOTAL_PANITIA_SEATS + RECOMMENDED_REGULAR_SEATS; // 300
export const TOTAL_REGULAR_SEATS =
  RECOMMENDED_REGULAR_SEATS + OVERFLOW_REGULAR_SEATS; // 355
export const TOTAL_SEATS = TOTAL_RECOMMENDED_SEATS + OVERFLOW_REGULAR_SEATS; // 450

const CANONICAL_BD_REGEX = /^([BD])([1-4])-(\d{1,2})-(\d{1,2})$/;
const BLOK_CODE_REGEX = /^(?:BLOK|BLOCK|DERET)[\s_-]*([1-4])[\s_-]+(\d{1,2})[\s_-]+(\d{1,2})$/;
const KT_CODE_REGEX = /^KT[\s_-]*(\d{1,2})[\s_-]*(\d{1,2})$/;
const KIRI_TENGAH_CODE_REGEX = /^KIRI[\s_-]*TENGAH[\s_-]+(\d{1,2})[\s_-]+(\d{1,2})$/;
const KANAN_TENGAH_CODE_REGEX = /^KANAN[\s_-]*TENGAH[\s_-]+(\d{1,2})[\s_-]+(\d{1,2})$/;
const KP_CODE_REGEX = /^KP[\s_-]*(\d{1,2})[\s_-]*(\d{1,2})$/;
const KANAN_POJOK_CODE_REGEX = /^KANAN[\s_-]*POJOK[\s_-]+(\d{1,2})[\s_-]+(\d{1,2})$/;
const HUMAN_BLOK_LABEL_REGEX = /(?:BLOK|DERET)\s*([1-4])\b.*?(?:BARIS|BRS)\s*(\d{1,2})\b.*?(?:NO\.?|KURSI|KOLOM|COL)\s*(\d{1,2})\b/i;
const HUMAN_NAMED_ZONE_REGEX = /(KIRI\s+TENGAH|KANAN\s+TENGAH|KANAN\s+POJOK).*?(?:BARIS|BRS)\s*(\d{1,2})\b.*?(?:NO\.?|KURSI|KOLOM|COL)\s*(\d{1,2})\b/i;
const LEGACY_KIRI_REGEX = /^KIRI-(\d{1,2})-(\d{1,2})$/;
const LEGACY_KANAN_REGEX = /^KANAN-(\d{1,2})-(\d{1,2})$/;

const SECTION_BY_ID: Record<SeatSectionId, SeatSectionConfig> = {
  d1: SEAT_SECTIONS[0],
  d2: SEAT_SECTIONS[1],
  d3: SEAT_SECTIONS[2],
  d4: SEAT_SECTIONS[3],
};

const SECTION_BY_BLOCK: Record<1 | 2 | 3 | 4, SeatSectionConfig> = {
  1: SEAT_SECTIONS[0],
  2: SEAT_SECTIONS[1],
  3: SEAT_SECTIONS[2],
  4: SEAT_SECTIONS[3],
};

function blockToSectionId(block: number): SeatSectionId | null {
  if (block === 1) return "d1";
  if (block === 2) return "d2";
  if (block === 3) return "d3";
  if (block === 4) return "d4";
  return null;
}

function resolveBlockFromSide(rawSide: unknown, rawLabel = ""): 1 | 2 | 3 | 4 | null {
  const side = String(rawSide || "").trim().toLowerCase();
  const label = String(rawLabel || "").trim().toLowerCase();

  if (side === "d1" || side === "b1" || side === "1" || side === "blok1" || side === "blok 1") {
    return 1;
  }
  if (
    side === "d2" ||
    side === "b2" ||
    side === "2" ||
    side === "blok2" ||
    side === "blok 2" ||
    side === "kt" ||
    side === "kiri_tengah" ||
    side === "kiri tengah"
  ) {
    return 2;
  }
  if (
    side === "d3" ||
    side === "b3" ||
    side === "3" ||
    side === "blok3" ||
    side === "blok 3" ||
    side === "kanan_tengah" ||
    side === "kanan tengah"
  ) {
    return 3;
  }
  if (
    side === "d4" ||
    side === "b4" ||
    side === "4" ||
    side === "blok4" ||
    side === "blok 4" ||
    side === "kp" ||
    side === "kanan_pojok" ||
    side === "kanan pojok"
  ) {
    return 4;
  }

  // Jangan pernah memetakan "Kiri Tengah", "Kanan Tengah", atau "Kanan Pojok" sebagai sayap kiri/kanan lama
  if (label.includes("kiri tengah")) return 2;
  if (label.includes("kanan tengah")) return 3;
  if (label.includes("kanan pojok")) return 4;

  if (side === "kiri" && !label.includes("tengah") && !side.includes("tengah")) {
    return 1;
  }

  return null;
}

/**
 * Mengembalikan zona kapasitas kursi:
 * - "recommended" (Baris 1-12, 300 kursi utama)
 * - "overflow" (Baris 13-18, 150 kursi cadangan saat 300 kursi penuh)
 */
export function getSeatZoneTier(row: number): SeatZoneTier {
  return row <= RECOMMENDED_MAX_ROW ? "recommended" : "overflow";
}

/**
 * Mengembalikan jenis sel kursi pada denah 4 blok resmi (7 - 7 - 6 - 7):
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
 * - Setiap keterisian baris yang terbuka mencapai >= 80%, otomatis membuka 2 baris berikutnya.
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
        const canonicalId = formatSeatId(sectionId, row, col);
        const legacyId = toLegacyDeretSeatId(canonicalId);
        if (occupiedSeats.has(canonicalId) || occupiedSeats.has(legacyId)) {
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

/**
 * Format ID kanonik standar tunggal: B{block}-{RR}-{CC} (contoh: B2-04-04).
 */
export function formatSeatId(
  sectionId: SeatSectionId,
  row: number,
  col: number
): string {
  const section = SECTION_BY_ID[sectionId];
  const block = section ? section.block : 1;
  const rowStr = String(row).padStart(2, "0");
  const colStr = String(col).padStart(2, "0");
  return `B${block}-${rowStr}-${colStr}`;
}

export function formatCanonicalSeatIdFromBlock(
  block: number,
  row: number,
  col: number
): string {
  const rowStr = String(row).padStart(2, "0");
  const colStr = String(col).padStart(2, "0");
  return `B${block}-${rowStr}-${colStr}`;
}

/**
 * Mengembalikan padanan awalan D{block}-{RR}-{CC} untuk pengecekan server terhadap data lama.
 */
export function toLegacyDeretSeatId(seatId: string): string {
  const canonical = canonicalizeSeatId(seatId);
  if (!canonical) return "";
  return `D${canonical.slice(1)}`;
}

export interface ParsedSeatInfo {
  id: string; // ID kanonik B{block}-{RR}-{CC} untuk blok 1-4, atau raw ID untuk Kanan lama
  block?: 1 | 2 | 3 | 4;
  side: SeatSectionId | LegacyWingSide;
  row: number;
  col: number;
  tier: GuestTier;
  isLegacy?: boolean;
}

function buildParsedBlockSeat(
  block: 1 | 2 | 3 | 4,
  row: number,
  col: number,
  options?: { allowHistorical?: boolean }
): ParsedSeatInfo | null {
  const section = SECTION_BY_BLOCK[block];
  if (!section || !Number.isInteger(row) || !Number.isInteger(col)) {
    return null;
  }
  if (row < 1 || col < 1) {
    return null;
  }

  const canonicalId = formatCanonicalSeatIdFromBlock(block, row, col);
  const kind = getSeatCellKind(section.id, row, col);

  if (row <= TOTAL_ROWS && col <= section.cols && kind !== "empty") {
    return {
      id: canonicalId,
      block,
      side: section.id,
      row,
      col,
      tier:
        kind === "vip" ? "vip" : kind === "panitia" ? "panitia" : "reguler",
    };
  }

  if (options?.allowHistorical && row <= 20 && col <= section.cols) {
    return {
      id: canonicalId,
      block,
      side: section.id,
      row,
      col,
      tier: "reguler",
      isLegacy: true,
    };
  }

  return null;
}

/**
 * Parser kanonik tunggal untuk seluruh format kode/label kursi:
 * - B{1-4}-{RR}-{CC} dan D{1-4}-{RR}-{CC} -> B{block}-{RR}-{CC}
 * - BLOK{1-4}-{RR}-{CC}, KT-{RR}-{CC} (Blok 2), KANAN_TENGAH-{RR}-{CC} (Blok 3), KP-{RR}-{CC} (Blok 4)
 * - Label manusia: "Blok 2 (Kiri Tengah) · Baris 4 · No. 4" -> B2-04-04
 * - Format lama KIRI-RR-CC hanya dipetakan ke Blok 1 jika TIDAK mengandung kata "Tengah".
 */
export function parseSeatId(
  seatId: string,
  options?: { allowHistorical?: boolean }
): ParsedSeatInfo | null {
  const raw = String(seatId || "").trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  const allowHist = Boolean(options?.allowHistorical);

  // 1. Format kanonik B{1-4}-RR-CC atau format lama D{1-4}-RR-CC
  const matchBD = CANONICAL_BD_REGEX.exec(upper);
  if (matchBD) {
    const block = Number(matchBD[2]) as 1 | 2 | 3 | 4;
    const row = Number(matchBD[3]);
    const col = Number(matchBD[4]);
    return buildParsedBlockSeat(block, row, col, { allowHistorical: allowHist });
  }

  // 2. Format BLOK1-04-05 / BLOCK1-04-05 / DERET1-04-05
  const matchBlok = BLOK_CODE_REGEX.exec(upper);
  if (matchBlok) {
    const block = Number(matchBlok[1]) as 1 | 2 | 3 | 4;
    const row = Number(matchBlok[2]);
    const col = Number(matchBlok[3]);
    return buildParsedBlockSeat(block, row, col, { allowHistorical: allowHist });
  }

  // 3. Format khusus blok tengah & pojok (dicek SEBELUM format KIRI/KANAN lama)
  const matchKT = KT_CODE_REGEX.exec(upper);
  if (matchKT) {
    return buildParsedBlockSeat(2, Number(matchKT[1]), Number(matchKT[2]), {
      allowHistorical: allowHist,
    });
  }

  const matchKiriTengah = KIRI_TENGAH_CODE_REGEX.exec(upper);
  if (matchKiriTengah) {
    return buildParsedBlockSeat(
      2,
      Number(matchKiriTengah[1]),
      Number(matchKiriTengah[2]),
      { allowHistorical: allowHist }
    );
  }

  const matchKananTengah = KANAN_TENGAH_CODE_REGEX.exec(upper);
  if (matchKananTengah) {
    return buildParsedBlockSeat(
      3,
      Number(matchKananTengah[1]),
      Number(matchKananTengah[2]),
      { allowHistorical: allowHist }
    );
  }

  const matchKP = KP_CODE_REGEX.exec(upper);
  if (matchKP) {
    return buildParsedBlockSeat(4, Number(matchKP[1]), Number(matchKP[2]), {
      allowHistorical: allowHist,
    });
  }

  const matchKananPojok = KANAN_POJOK_CODE_REGEX.exec(upper);
  if (matchKananPojok) {
    return buildParsedBlockSeat(
      4,
      Number(matchKananPojok[1]),
      Number(matchKananPojok[2]),
      { allowHistorical: allowHist }
    );
  }

  // 4. Label manusia dengan nomor Blok/Deret eksplisit (mis. "Blok 2 (Kiri Tengah) · Baris 4 · No. 4")
  const matchHumanBlok = HUMAN_BLOK_LABEL_REGEX.exec(raw);
  if (matchHumanBlok) {
    const block = Number(matchHumanBlok[1]) as 1 | 2 | 3 | 4;
    const row = Number(matchHumanBlok[2]);
    const col = Number(matchHumanBlok[3]);
    return buildParsedBlockSeat(block, row, col, { allowHistorical: allowHist });
  }

  // 5. Label manusia dengan nama zona tanpa nomor blok ("Kiri Tengah · Baris 4 · No. 4")
  const matchHumanZone = HUMAN_NAMED_ZONE_REGEX.exec(raw);
  if (matchHumanZone) {
    const zoneText = matchHumanZone[1].replace(/\s+/g, " ").toUpperCase();
    const block: 2 | 3 | 4 =
      zoneText === "KIRI TENGAH"
        ? 2
        : zoneText === "KANAN TENGAH"
        ? 3
        : 4;
    return buildParsedBlockSeat(
      block,
      Number(matchHumanZone[2]),
      Number(matchHumanZone[3]),
      { allowHistorical: allowHist }
    );
  }

  // 6. Format lama KIRI-RR-CC (HANYA ke Blok 1 jika TIDAK mengandung "TENGAH")
  if (!upper.includes("TENGAH")) {
    const matchLegacyKiri = LEGACY_KIRI_REGEX.exec(upper);
    if (matchLegacyKiri) {
      return buildParsedBlockSeat(
        1,
        Number(matchLegacyKiri[1]),
        Number(matchLegacyKiri[2]),
        { allowHistorical: allowHist }
      );
    }
  }

  // 7. Format lama KANAN-RR-CC (HANYA untuk tampilan baca jika TIDAK mengandung "TENGAH" / "POJOK")
  if (allowHist && !upper.includes("TENGAH") && !upper.includes("POJOK")) {
    const matchLegacyKanan = LEGACY_KANAN_REGEX.exec(upper);
    if (matchLegacyKanan) {
      const row = Number(matchLegacyKanan[1]);
      const col = Number(matchLegacyKanan[2]);
      if (row >= 1 && row <= 20 && col >= 1 && col <= 10) {
        return {
          id: `KANAN-${String(row).padStart(2, "0")}-${String(col).padStart(2, "0")}`,
          side: "kanan",
          row,
          col,
          tier: row <= 2 ? "vip" : "reguler",
          isLegacy: true,
        };
      }
    }
  }

  return null;
}

/**
 * Mengembalikan ID kursi kanonik B{block}-{RR}-{CC} jika valid (termasuk VIP/Panitia untuk cek keterisian).
 */
export function canonicalizeSeatId(
  rawSeat: string,
  options?: { allowHistorical?: boolean }
): string | null {
  const parsed = parseSeatId(rawSeat, options);
  if (!parsed || !parsed.block) return null;
  return parsed.id;
}

/**
 * Menormalkan dokumen dari koleksi `seats` menjadi ID kanonik B{block}-{RR}-{CC}
 * dari ID dokumen maupun field (`block`, `side`, `row`, `col`, `label`).
 */
export function canonicalizeSeatDoc(
  docId: string,
  data?: Record<string, unknown>
): string | null {
  const fromId = parseSeatId(docId, { allowHistorical: true });
  if (fromId?.block) {
    return fromId.id;
  }

  if (data) {
    const rawBlock = Number(data.block);
    const rawRow = Number(data.row);
    const rawCol = Number(data.col);
    const rawLabel = typeof data.label === "string" ? data.label : "";

    if (
      Number.isInteger(rawBlock) &&
      rawBlock >= 1 &&
      rawBlock <= 4 &&
      Number.isInteger(rawRow) &&
      Number.isInteger(rawCol)
    ) {
      const fromFields = buildParsedBlockSeat(
        rawBlock as 1 | 2 | 3 | 4,
        rawRow,
        rawCol,
        { allowHistorical: true }
      );
      if (fromFields?.block) {
        return fromFields.id;
      }
    }

    const sideBlock = resolveBlockFromSide(data.side, rawLabel);
    if (sideBlock && Number.isInteger(rawRow) && Number.isInteger(rawCol)) {
      const fromSide = buildParsedBlockSeat(sideBlock, rawRow, rawCol, {
        allowHistorical: true,
      });
      if (fromSide?.block) {
        return fromSide.id;
      }
    }

    if (rawLabel) {
      const fromLabel = parseSeatId(rawLabel, { allowHistorical: true });
      if (fromLabel?.block) {
        return fromLabel.id;
      }
    }
  }

  return null;
}

/**
 * Mengekstrak daftar kode kursi kanonik B{block}-{RR}-{CC} dari dokumen `rsvps`:
 * - PRIORITAS UTAMA: `kursiIds`. Jika `kursiIds` ada dan tidak kosong, JANGAN gabungkan `kursiLabels`.
 * - CADANGAN: `kursiLabels` hanya dibaca jika `kursiIds` benar-benar kosong.
 */
export function extractSeatIdsFromRsvp(rsvp: {
  kursiIds?: unknown;
  kursiLabels?: unknown;
}): string[] {
  const rawIds = Array.isArray(rsvp?.kursiIds)
    ? rsvp.kursiIds.map((item) => String(item || "").trim()).filter(Boolean)
    : [];

  const sourceList =
    rawIds.length > 0
      ? rawIds
      : Array.isArray(rsvp?.kursiLabels)
      ? rsvp.kursiLabels.map((item) => String(item || "").trim()).filter(Boolean)
      : [];

  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of sourceList) {
    const canonical = canonicalizeSeatId(item, { allowHistorical: true });
    if (canonical && !seen.has(canonical)) {
      seen.add(canonical);
      result.push(canonical);
    }
  }
  return result;
}

export function formatShortSeatCode(seatId: string): string {
  const parsed = parseSeatId(seatId, { allowHistorical: true });
  if (!parsed) return seatId;
  if (parsed.isLegacy && (parsed.side === "kiri" || parsed.side === "kanan")) {
    return `B${parsed.row}·${String(parsed.col).padStart(2, "0")}`;
  }
  return `B${parsed.row}·${parsed.col}`;
}

/**
 * Format label standar resmi:
 * "Blok {block} ({subtitle}) · Baris {row} · No. {col}"
 * Contoh: "Blok 3 (Kanan Tengah) · Baris 4 · No. 5"
 */
export function formatSeatLabel(seatId: string): string {
  const parsed = parseSeatId(seatId, { allowHistorical: true });
  if (!parsed) return seatId;
  if (!parsed.block && (parsed.side === "kiri" || parsed.side === "kanan")) {
    const sideLabel = parsed.side === "kiri" ? "Sayap Kiri" : "Sayap Kanan";
    return `${sideLabel} · Baris ${parsed.row} · No. ${parsed.col}`;
  }
  const section = parsed.block
    ? SECTION_BY_BLOCK[parsed.block]
    : SECTION_BY_ID[parsed.side as SeatSectionId];
  if (section) {
    return `${section.label} (${section.positionLabel}) · Baris ${parsed.row} · No. ${parsed.col}`;
  }
  return `Blok ${parsed.block || ""} · Baris ${parsed.row} · No. ${parsed.col}`;
}

export function isSeatAllowedForTier(seatId: string, tier: GuestTier): boolean {
  if (isNoSeatTier(tier)) return false;
  const parsed = parseSeatId(seatId);
  if (!parsed || !parsed.block || parsed.isLegacy) return false;
  const sectionId = blockToSectionId(parsed.block);
  if (!sectionId) return false;
  return getSeatCellKind(sectionId, parsed.row, parsed.col) === "reguler";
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
