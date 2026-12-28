import { useMemo, useState } from "react";
import { ArrowLeftRight, Check } from "lucide-react";
import {
  extractSeatIdsFromRsvp,
  formatSeatId,
  formatSeatLabel,
  getSeatCellKind,
  normalizeGuestTier,
  OVERFLOW_START_ROW,
  parseSeatId,
  RECOMMENDED_MAX_ROW,
  SEAT_SECTIONS,
  TOTAL_PANITIA_SEATS,
  TOTAL_RECOMMENDED_SEATS,
  TOTAL_ROWS,
  TOTAL_VIP_SEATS,
} from "../utils/seats";
import Reveal from "./Reveal";

const RECOMMENDED_ROWS = Array.from(
  { length: RECOMMENDED_MAX_ROW },
  (_, i) => i + 1
);
const OVERFLOW_ROWS = Array.from(
  { length: TOTAL_ROWS - OVERFLOW_START_ROW + 1 },
  (_, i) => OVERFLOW_START_ROW + i
);

function getSectionFlexClass(cols) {
  return cols === 7 ? "flex-[7]" : "flex-[6]";
}

function getSectionGridClass(cols) {
  return cols === 7 ? "grid-cols-7" : "grid-cols-6";
}

/**
 * Denah layout kursi 4 blok (300 kursi resmi) secara 100% BACA-SAJA (read-only)
 * untuk setiap undangan terdaftar (Reguler, VIP, dan Panitia):
 * - Hanya menyorot kursi milik tamu yang tertera pada undangan ini dengan warna hijau.
 * - Seluruh kursi reguler lainnya ditampilkan putih tanpa informasi tamu lain.
 * - Tidak melakukan pembacaan daftar tamu lain maupun operasi tulis/ubah/hapus ke Firestore.
 */
export default function ReadOnlySeatMapSection({ session }) {
  const tier = normalizeGuestTier(session?.kategoriTamu);
  const isVip = tier === "vip";
  const isPanitia = tier === "panitia";
  const tierDisplay = isVip ? "VIP" : isPanitia ? "Panitia & Pengisi" : "Reguler";

  const [inspectedSeat, setInspectedSeat] = useState(null);

  const mySeatIds = useMemo(() => {
    const extracted = extractSeatIdsFromRsvp({
      kursiIds: session?.kursiIds,
      kursiLabels: session?.kursiLabels,
    });
    return new Set(extracted);
  }, [session?.kursiIds, session?.kursiLabels]);

  const mySeatList = useMemo(() => Array.from(mySeatIds), [mySeatIds]);

  const { sectionTotals, hasOwnOverflowSeat } = useMemo(() => {
    const totals = {};

    for (const section of SEAT_SECTIONS) {
      let mainTotal = 0;
      for (let row = 1; row <= RECOMMENDED_MAX_ROW; row += 1) {
        for (let col = 1; col <= section.cols; col += 1) {
          if (getSeatCellKind(section.id, row, col) !== "empty") {
            mainTotal += 1;
          }
        }
      }
      totals[section.id] = mainTotal;
    }

    let overflowFound = false;
    for (const seatId of mySeatIds) {
      const parsed = parseSeatId(seatId, { allowHistorical: true });
      if (
        parsed?.block &&
        parsed.row >= OVERFLOW_START_ROW &&
        parsed.row <= TOTAL_ROWS
      ) {
        overflowFound = true;
        break;
      }
    }

    return {
      sectionTotals: totals,
      hasOwnOverflowSeat: overflowFound,
    };
  }, [mySeatIds]);

  const showOwnSeatLegend = mySeatList.length > 0;

  function describeSeatCell(kind, seatId, isMine) {
    const baseLabel = formatSeatLabel(seatId);
    if (isMine) {
      return `${baseLabel} — Kursi Anda`;
    }
    if (kind === "vip") {
      return isVip ? `${baseLabel} — Area VIP Anda` : `${baseLabel} — Area VIP`;
    }
    if (kind === "panitia") {
      return isPanitia
        ? `${baseLabel} — Area Panitia & Pengisi Anda`
        : `${baseLabel} — Area Panitia & Pengisi`;
    }
    return baseLabel;
  }

  function renderSeatCell(section, row, col) {
    const kind = getSeatCellKind(section.id, row, col);
    if (kind === "empty") {
      return (
        <div
          key={`ro-${section.id}-${row}-${col}-empty`}
          aria-hidden="true"
          className="h-9 sm:h-9 lg:h-8"
        />
      );
    }

    const seatId = formatSeatId(section.id, row, col);
    const isMine = mySeatIds.has(seatId);
    const cellDesc = describeSeatCell(kind, seatId, isMine);
    const isInspected = inspectedSeat?.seatId === seatId;

    let stateClass =
      "border border-[#D5CEDB] bg-white text-[#1A0B22] hover:border-[#8A00B8]/50";
    let content = <span className="tabular-nums">{col}</span>;

    if (isMine) {
      stateClass =
        "border-2 border-[#085A40] bg-[#0B6E4F] text-white font-bold ring-2 ring-[#D6B87A]/70";
      content = (
        <span className="inline-flex items-center justify-center gap-0.5 tabular-nums leading-none">
          <Check className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <span>{col}</span>
        </span>
      );
    } else if (kind === "vip") {
      const vipHighlight = isVip
        ? "border-[#8B0D14]/50 ring-1 ring-[#D6B87A]/80"
        : "border-[#D97706]/50";
      stateClass = `border bg-[#FFFBEB] text-[#92400E] ${vipHighlight} hover:border-[#D97706]`;
      content = (
        <span className="text-[10px] font-semibold tracking-tight">VIP</span>
      );
    } else if (kind === "panitia") {
      const panitiaHighlight = isPanitia
        ? "border-[#0C2142]/50 ring-1 ring-[#D6B87A]/80"
        : "border-[#059669]/45";
      stateClass = `border bg-[#ECFDF5] text-[#065F46] ${panitiaHighlight} hover:border-[#059669]`;
      content = <span className="text-[10px] font-semibold">P</span>;
    }

    const inspectedClass = isInspected
      ? "outline-2 outline-offset-1 outline-[#3B0052]"
      : "";

    return (
      <button
        key={`ro-${seatId}`}
        type="button"
        onClick={() => setInspectedSeat({ seatId, description: cellDesc })}
        title={cellDesc}
        aria-label={cellDesc}
        aria-pressed={isInspected}
        className={`h-9 sm:h-9 lg:h-8 rounded text-[11px] font-semibold flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#3B0052] ${stateClass} ${inspectedClass}`}
      >
        {content}
      </button>
    );
  }

  function renderBlock(section, rowList, showTotal) {
    const totalSeats = sectionTotals[section.id];
    return (
      <div
        key={`ro-block-${section.id}`}
        className={`${getSectionFlexClass(section.cols)} min-w-0 flex flex-col gap-2`}
      >
        <div className="h-[44px] flex flex-col justify-end text-center space-y-0.5 pb-1">
          <p className="text-sm font-semibold text-[#0A0010] leading-tight">
            {section.label}
          </p>
          <p className="text-[11px] text-[#6B5B75] leading-tight tabular-nums whitespace-nowrap">
            {section.positionLabel} · {section.cols} kol
          </p>
        </div>

        <div className="rounded-lg border border-[#E9E6EC] bg-[#FFFFFF] p-2 space-y-1.5 flex-1">
          {rowList.map((row) => (
            <div
              key={`ro-${section.id}-r${row}`}
              className={`grid ${getSectionGridClass(section.cols)} gap-1`}
            >
              {Array.from({ length: section.cols }, (_, idx) =>
                renderSeatCell(section, row, idx + 1)
              )}
            </div>
          ))}
        </div>

        {showTotal && (
          <p className="text-center text-xs text-[#6B5B75] tabular-nums pt-0.5">
            {totalSeats} kursi
          </p>
        )}
      </div>
    );
  }

  function renderRowNumbersColumn(rowList) {
    return (
      <div className="sticky left-0 z-10 bg-[#FFFFFF] w-7 pr-1.5 shrink-0 flex flex-col gap-2">
        <div className="h-[44px] pb-1 text-right text-[10px] font-semibold text-[#6B5B75] flex flex-col justify-end">
          Brs
        </div>
        <div className="py-2 space-y-1.5 border border-transparent">
          {rowList.map((row) => (
            <div
              key={`ro-rnum-${row}`}
              className="h-9 sm:h-9 lg:h-8 flex items-center justify-end text-[11px] font-semibold text-[#6B5B75] tabular-nums"
            >
              {row}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section
      id="denah-kursi"
      aria-labelledby="readonly-seatmap-heading"
      className="bg-[#FFFFFF] border-t border-[#E9E6EC] px-5 sm:px-8 lg:px-12 py-16 sm:py-24"
    >
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header & Ringkasan Posisi Tamu */}
        <Reveal>
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold tracking-[0.14em] text-[#9B793E]">
              Denah Ruangan · {TOTAL_RECOMMENDED_SEATS} Kursi Resmi
            </p>
            <h2
              id="readonly-seatmap-heading"
              className="font-serif font-semibold text-3xl sm:text-4xl text-[#0A0010] tracking-tight text-balance"
            >
              Denah Tempat Duduk
            </h2>
            <p className="text-sm sm:text-base text-[#6B5B75] leading-relaxed">
              {mySeatList.length > 0
                ? "Hanya kursi yang tertera pada undangan Anda yang ditandai hijau agar mudah ditemukan saat tiba di lokasi ibadah."
                : isVip
                ? "Sebagai tamu VIP, area duduk Anda berada di Blok 2 & Blok 3 (Baris 1–3, total 39 kursi)."
                : isPanitia
                ? "Sebagai Panitia & Pengisi, area duduk Anda berada di Blok 4 (Baris 1–8, total 56 kursi)."
                : "Tata letak 4 blok tempat duduk resmi ibadah."}
            </p>
          </div>
        </Reveal>

        {/* Ringkasan kursi / area milik tamu sendiri */}
        {mySeatList.length > 0 ? (
          <div className="py-4 border-y border-[#E9E6EC] flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-sm">
            <span className="font-semibold text-[#0A0010] shrink-0">
              Kursi Anda ({mySeatList.length}):
            </span>
            <span className="font-semibold tabular-nums text-[#0B6E4F]">
              {mySeatList.map((id) => formatSeatLabel(id)).join(" · ")}
            </span>
          </div>
        ) : (
          (isVip || isPanitia) && (
            <div className="py-4 border-y border-[#E9E6EC] flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-sm">
              <span className="font-semibold text-[#0A0010] shrink-0">
                Area {tierDisplay}:
              </span>
              <span
                className={`font-medium ${
                  isVip ? "text-[#8B0D14]" : "text-[#0C2142]"
                }`}
              >
                {isVip
                  ? "Blok 2 (Kiri Tengah) & Blok 3 (Kanan Tengah) · Baris 1–3"
                  : "Blok 4 (Kanan Pojok) · Baris 1–8"}
              </span>
            </div>
          )
        )}

        {/* Legenda ringkas tanpa kapsul/pill */}
        <div className="space-y-3 pb-4 border-b border-[#E9E6EC]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-[#6B5B75]">
            {showOwnSeatLegend && (
              <div className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded border-2 border-[#085A40] bg-[#0B6E4F] ring-2 ring-[#D6B87A]/70 text-white inline-flex items-center justify-center text-[10px] font-bold"
                >
                  <Check className="w-3 h-3" />
                </span>
                <span className="font-semibold text-[#0A0010]">Kursi Anda</span>
              </div>
            )}

            <div className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="w-6 h-6 rounded border border-[#D5CEDB] bg-white inline-flex items-center justify-center text-[11px] font-semibold text-[#1A0B22] tabular-nums"
              >
                1
              </span>
              <span>Kursi Lainnya</span>
            </div>

            <div className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`px-1.5 h-6 rounded border bg-[#FFFBEB] text-[#92400E] inline-flex items-center justify-center text-[10px] font-semibold ${
                  isVip
                    ? "border-[#8B0D14]/50 ring-1 ring-[#D6B87A]/80"
                    : "border-[#D97706]/50"
                }`}
              >
                VIP
              </span>
              <span className={isVip ? "font-semibold text-[#0A0010]" : ""}>
                VIP ({TOTAL_VIP_SEATS}){isVip ? " · Area Anda" : ""}
              </span>
            </div>

            <div className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`w-6 h-6 rounded border bg-[#ECFDF5] text-[#065F46] inline-flex items-center justify-center text-[10px] font-semibold ${
                  isPanitia
                    ? "border-[#0C2142]/50 ring-1 ring-[#D6B87A]/80"
                    : "border-[#059669]/45"
                }`}
              >
                P
              </span>
              <span className={isPanitia ? "font-semibold text-[#0A0010]" : ""}>
                Panitia &amp; Pengisi ({TOTAL_PANITIA_SEATS})
                {isPanitia ? " · Area Anda" : ""}
              </span>
            </div>
          </div>

          <p
            className="text-xs sm:text-sm text-[#6B5B75] min-h-[20px]"
            role="status"
            aria-live="polite"
          >
            {inspectedSeat
              ? inspectedSeat.description
              : "Ketuk kursi mana saja untuk melihat keterangan blok, baris, dan nomor kursi."}
          </p>
        </div>

        {/* Petunjuk geser samping untuk ponsel & tablet */}
        <div className="lg:hidden flex items-center justify-center gap-2 text-xs font-medium text-[#3B0052] bg-[#F3EEF7] border border-[#E2D9EA] rounded-lg px-3 py-2">
          <ArrowLeftRight
            className="w-4 h-4 text-[#8A00B8] shrink-0"
            aria-hidden="true"
          />
          <span>Geser denah ke kiri/kanan untuk melihat Blok 1–4 secara utuh</span>
        </div>

        {/* Denah 4 Blok Terpadu (300 Kursi Utama, selaras Dashboard Admin) */}
        <div className="overflow-x-auto overscroll-x-contain pb-2">
          <div className="min-w-[1080px] lg:min-w-0 lg:w-full space-y-6">
            {/* Header Panggung */}
            <div className="pl-9 text-center space-y-2.5">
              <div className="max-w-xl mx-auto">
                <div
                  className="h-2.5 w-full rounded-full bg-[#0A0010]"
                  aria-hidden="true"
                />
                <div className="mt-3 pb-2.5 border-b border-[#D6B87A] inline-block px-12">
                  <span className="text-sm font-semibold tracking-[0.28em] text-[#0A0010]">
                    PANGGUNG
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#6B5B75]">
                Blok 2 &amp; Blok 3 (Baris 1–3) merupakan Area VIP (
                {TOTAL_VIP_SEATS} kursi) · Blok 4 sisi kanan depan merupakan
                Area Panitia &amp; Pengisi ({TOTAL_PANITIA_SEATS} kursi)
              </p>
            </div>

            {/* Grid 4 Blok Utama (Baris 1–12 = 300 Kursi) */}
            <div className="flex items-stretch gap-3 lg:gap-4">
              {renderRowNumbersColumn(RECOMMENDED_ROWS)}
              {SEAT_SECTIONS.map((section) =>
                renderBlock(section, RECOMMENDED_ROWS, true)
              )}
            </div>

            {/* Area Lanjutan (Baris 13–18): HANYA muncul jika kursi tamu ini sendiri berada di baris 13–18 */}
            {hasOwnOverflowSeat && (
              <div className="pt-6 border-t border-dashed border-[#D5CEDB] space-y-4">
                <div className="pl-9 text-xs font-semibold text-[#3B0052]">
                  Area Lanjutan (Baris {OVERFLOW_START_ROW}–{TOTAL_ROWS})
                </div>
                <div className="flex items-stretch gap-3 lg:gap-4">
                  {renderRowNumbersColumn(OVERFLOW_ROWS)}
                  {SEAT_SECTIONS.map((section) =>
                    renderBlock(section, OVERFLOW_ROWS, false)
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
