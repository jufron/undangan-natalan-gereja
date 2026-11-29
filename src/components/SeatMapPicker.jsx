import { useMemo, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { CONTENT } from "../config/content";
import {
  COLS_PER_ROW,
  formatSeatId,
  formatSeatLabel,
  getSeatTier,
  ROWS_PER_SIDE,
  VIP_MAX_ROW,
} from "../utils/seats";

const ROWS = Array.from({ length: ROWS_PER_SIDE }, (_, i) => i + 1);
const COLS = Array.from({ length: COLS_PER_ROW }, (_, i) => i + 1);

/**
 * Denah 300 kursi interaktif: 150 Kiri + 150 Kanan (15 baris x 10 kursi per sisi).
 * Baris 1-2 = VIP (40 kursi), Baris 3-15 = Reguler (260 kursi).
 */
export default function SeatMapPicker({
  tier,
  targetCount,
  selectedSeatIds,
  onChange,
  occupiedSeats,
  loadingSeats,
  error,
}) {
  const [activeMobileWing, setActiveMobileWing] = useState("kiri");
  const [selectionHint, setSelectionHint] = useState("");

  const selectedSet = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);

  const wingAvailability = useMemo(() => {
    const counts = { kiri: 0, kanan: 0 };
    for (const side of ["kiri", "kanan"]) {
      for (const row of ROWS) {
        if (getSeatTier(row) !== tier) continue;
        for (const col of COLS) {
          const seatId = formatSeatId(side, row, col);
          if (!occupiedSeats.has(seatId)) {
            counts[side] += 1;
          }
        }
      }
    }
    return counts;
  }, [occupiedSeats, tier]);

  const totalZoneAvailable = wingAvailability.kiri + wingAvailability.kanan;

  function handleSeatClick(seatId) {
    setSelectionHint("");
    if (occupiedSeats.has(seatId)) return;

    if (selectedSet.has(seatId)) {
      onChange(selectedSeatIds.filter((id) => id !== seatId));
      return;
    }

    if (targetCount === 1) {
      onChange([seatId]);
      return;
    }

    if (selectedSeatIds.length >= targetCount) {
      setSelectionHint(
        `Sudah memilih ${targetCount} kursi. Klik kursi terpilih untuk melepasnya terlebih dahulu.`
      );
      return;
    }

    onChange([...selectedSeatIds, seatId]);
  }

  function renderWing(side, wingLabel) {
    return (
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 pb-3 mb-3 border-b border-[#E9E6EC]">
          <h4 className="text-sm font-semibold text-[#0A0010]">{wingLabel}</h4>
          <span className="text-xs text-[#6B5B75] tabular-nums">
            {wingAvailability[side]} kursi {tier === "vip" ? "VIP" : "Reguler"} tersedia
          </span>
        </div>

        <p className="md:hidden text-[11px] text-[#6B5B75] mb-2">
          {CONTENT.rsvp.seats.mobilePanHint}
        </p>

        <div className="overflow-x-auto pb-2">
          <div className="min-w-[468px] md:min-w-0 space-y-1.5">
            {ROWS.map((row) => {
              const rowTier = getSeatTier(row);
              const isAllowedRow = rowTier === tier;
              const isVipRow = rowTier === "vip";
              const showZoneDivider = row === VIP_MAX_ROW + 1;

              return (
                <div key={`${side}-row-${row}`}>
                  {showZoneDivider && (
                    <div className="flex items-center gap-2 py-2 my-1">
                      <span className="h-[1px] flex-1 bg-[#D6B87A]/60" />
                      <span className="text-[11px] font-medium text-[#6B5B75]">
                        Batas VIP & Reguler
                      </span>
                      <span className="h-[1px] flex-1 bg-[#D6B87A]/60" />
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <div className="w-14 shrink-0 flex items-center justify-between text-xs tabular-nums">
                      <span
                        className={`font-semibold ${
                          isVipRow ? "text-[#9B793E]" : "text-[#6B5B75]"
                        }`}
                      >
                        B{String(row).padStart(2, "0")}
                      </span>
                      {isVipRow && (
                        <span className="text-[10px] font-semibold text-[#9B793E]">
                          VIP
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-10 gap-1 sm:gap-1.5 flex-1">
                      {COLS.map((col) => {
                        const seatId = formatSeatId(side, row, col);
                        const isOccupied = occupiedSeats.has(seatId);
                        const isSelected = selectedSet.has(seatId);

                        let stateClass = "";
                        if (!isAllowedRow) {
                          stateClass =
                            "border border-dashed border-[#E9E6EC] bg-[#FBF8FD] text-[#6B5B75]/35 cursor-not-allowed";
                        } else if (isOccupied) {
                          stateClass =
                            "border border-[#E9E6EC] bg-[#E9E6EC] text-[#6B5B75]/60 cursor-not-allowed";
                        } else if (isSelected) {
                          stateClass =
                            tier === "vip"
                              ? "border border-[#9B793E] bg-[#9B793E] text-white font-semibold cursor-pointer"
                              : "border border-[#8A00B8] bg-[#8A00B8] text-white font-semibold cursor-pointer";
                        } else {
                          stateClass = isVipRow
                            ? "border border-[#D6B87A] bg-white text-[#0A0010] hover:border-[#9B793E] hover:bg-[#9B793E]/10 cursor-pointer"
                            : "border border-[#D5CEDB] bg-white text-[#1A0B22] hover:border-[#8A00B8] hover:bg-[#8A00B8]/8 cursor-pointer";
                        }

                        return (
                          <button
                            key={seatId}
                            type="button"
                            disabled={!isAllowedRow || isOccupied}
                            onClick={() => handleSeatClick(seatId)}
                            aria-pressed={isSelected}
                            aria-label={`${formatSeatLabel(seatId)} — ${
                              !isAllowedRow
                                ? "Khusus zona lain"
                                : isOccupied
                                ? "Sudah terisi"
                                : isSelected
                                ? "Dipilih"
                                : "Tersedia"
                            }`}
                            className={`h-11 md:h-9 rounded-md text-xs font-medium tabular-nums flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8A00B8] ${stateClass}`}
                          >
                            {isOccupied ? (
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isSelected ? (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <span>{col}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-8 border-t border-[#E9E6EC] space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] text-[#9B793E] mb-1">
            {tier === "vip"
              ? CONTENT.welcome.tierVipLabel
              : CONTENT.welcome.tierRegulerLabel}
          </p>
          <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0A0010] tracking-tight">
            {CONTENT.rsvp.seats.sectionTitle}
          </h3>
          <p className="mt-1.5 text-sm text-[#6B5B75] leading-relaxed max-w-2xl">
            {tier === "vip"
              ? CONTENT.rsvp.seats.vipHelper
              : CONTENT.rsvp.seats.regulerHelper}
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <span className="text-sm font-semibold text-[#0A0010] tabular-nums">
            Kursi dipilih: {selectedSeatIds.length} / {targetCount}
          </span>
          {selectedSeatIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectionHint("");
                onChange([]);
              }}
              className="min-h-[44px] py-2 text-xs sm:text-sm font-semibold text-[#8A00B8] hover:text-[#3B0052] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              {CONTENT.rsvp.seats.clearSelection}
            </button>
          )}
        </div>
      </div>

      {/* Legenda status kursi (kombinasi bentuk + label teks, bukan warna saja) */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-[#6B5B75] py-3 border-y border-[#E9E6EC]">
        <div className="inline-flex items-center gap-2">
          <span
            className={`w-5 h-5 rounded border bg-white inline-flex items-center justify-center text-[10px] font-semibold text-[#1A0B22] ${
              tier === "vip" ? "border-[#D6B87A]" : "border-[#D5CEDB]"
            }`}
            aria-hidden="true"
          >
            1
          </span>
          <span>Tersedia ({tier === "vip" ? "VIP" : "Reguler"})</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className={`w-5 h-5 rounded text-white inline-flex items-center justify-center ${
              tier === "vip" ? "bg-[#9B793E]" : "bg-[#8A00B8]"
            }`}
            aria-hidden="true"
          >
            <Check className="w-3 h-3" />
          </span>
          <span>Dipilih Anda</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className="w-5 h-5 rounded border border-[#E9E6EC] bg-[#E9E6EC] text-[#6B5B75] inline-flex items-center justify-center"
            aria-hidden="true"
          >
            <X className="w-3 h-3" />
          </span>
          <span>Sudah Terisi</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className="w-5 h-5 rounded border border-dashed border-[#D5CEDB] bg-[#FBF8FD] inline-block"
            aria-hidden="true"
          />
          <span>
            {tier === "vip" ? "Zona Reguler (Baris 3–15)" : "Khusus VIP (Baris 1–2)"}
          </span>
        </div>
      </div>

      {loadingSeats ? (
        <div className="py-12 flex items-center justify-center gap-2.5 text-sm text-[#6B5B75]">
          <Loader2 className="w-4 h-4 animate-spin text-[#8A00B8]" aria-hidden="true" />
          <span>{CONTENT.rsvp.seats.loadingLabel}</span>
        </div>
      ) : totalZoneAvailable === 0 ? (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {CONTENT.rsvp.seats.zoneFullMessage}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Panggung / Altar di bagian depan */}
          <div className="border-y border-[#0A0010]/20 bg-white py-2.5 text-center">
            <p className="text-xs font-semibold tracking-[0.22em] text-[#0A0010]">
              {CONTENT.rsvp.seats.stageLabel}
            </p>
          </div>

          {/* Tab pemilih sayap pada layar mobile */}
          <div className="md:hidden grid grid-cols-2 gap-1 p-1 bg-[#E9E6EC]/70 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveMobileWing("kiri")}
              className={`min-h-[44px] px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeMobileWing === "kiri"
                  ? "bg-white text-[#0A0010] shadow-xs"
                  : "text-[#6B5B75] hover:text-[#1A0B22]"
              }`}
            >
              Sayap Kiri ({wingAvailability.kiri})
            </button>
            <button
              type="button"
              onClick={() => setActiveMobileWing("kanan")}
              className={`min-h-[44px] px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeMobileWing === "kanan"
                  ? "bg-white text-[#0A0010] shadow-xs"
                  : "text-[#6B5B75] hover:text-[#1A0B22]"
              }`}
            >
              Sayap Kanan ({wingAvailability.kanan})
            </button>
          </div>

          {/* Tampilan mobile: 1 sayap aktif */}
          <div className="md:hidden">
            {activeMobileWing === "kiri"
              ? renderWing("kiri", CONTENT.rsvp.seats.leftWingLabel)
              : renderWing("kanan", CONTENT.rsvp.seats.rightWingLabel)}
          </div>

          {/* Tampilan desktop/tablet: Kiri + Lorong Tengah + Kanan berdampingan */}
          <div className="hidden md:flex items-stretch gap-5 lg:gap-7">
            {renderWing("kiri", CONTENT.rsvp.seats.leftWingLabel)}

            <div
              aria-hidden="true"
              className="w-8 shrink-0 border-x border-dashed border-[#D5CEDB] flex items-center justify-center"
            >
              <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] tracking-[0.2em] text-[#6B5B75]/75">
                {CONTENT.rsvp.seats.aisleLabel}
              </span>
            </div>

            {renderWing("kanan", CONTENT.rsvp.seats.rightWingLabel)}
          </div>
        </div>
      )}

      {/* Ringkasan kursi terpilih */}
      <div className="pt-4 border-t border-[#E9E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-[#1A0B22]">Kursi terpilih:</span>
        {selectedSeatIds.length === 0 ? (
          <span className="text-[#6B5B75]">{CONTENT.rsvp.seats.selectedEmpty}</span>
        ) : (
          <span className="font-medium text-[#8A00B8] tabular-nums">
            {selectedSeatIds.map((id) => formatSeatLabel(id)).join(" · ")}
          </span>
        )}
      </div>

      {selectionHint && (
        <p className="text-xs sm:text-sm text-[#7A5B21]" role="status">
          {selectionHint}
        </p>
      )}

      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
