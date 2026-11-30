import { useMemo, useState } from "react";
import { Check, Loader2, RefreshCw, X } from "lucide-react";
import { CONTENT } from "../config/content";
import {
  COLS_PER_ROW,
  formatSeatId,
  formatSeatLabel,
  formatShortSeatCode,
  getSeatTier,
  ROWS_PER_SIDE,
  VIP_MAX_ROW,
} from "../utils/seats";

const ALL_ROWS = Array.from({ length: ROWS_PER_SIDE }, (_, i) => i + 1);
const COLS = Array.from({ length: COLS_PER_ROW }, (_, i) => i + 1);

/**
 * Denah 300 kursi interaktif fokus zona aktif (VIP Baris 1–2 atau Reguler Baris 3–15)
 * dengan pemilih Sayap Kiri/Kanan, tombol besar 48px tanpa geser samping di HP,
 * dan rincian posisi kursi yang mudah dibaca.
 */
export default function SeatMapPicker({
  tier,
  targetCount,
  selectedSeatIds,
  onChange,
  occupiedSeats,
  loadingSeats,
  refreshingSeats = false,
  onRefreshSeats = null,
  error,
}) {
  const [activeWing, setActiveWing] = useState("kiri");
  const [selectionHint, setSelectionHint] = useState("");

  const selectedSet = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);

  const activeRows = useMemo(
    () => ALL_ROWS.filter((row) => getSeatTier(row) === tier),
    [tier]
  );

  const wingStats = useMemo(() => {
    const stats = {
      kiri: { available: 0, selected: 0 },
      kanan: { available: 0, selected: 0 },
    };

    for (const side of ["kiri", "kanan"]) {
      for (const row of activeRows) {
        for (const col of COLS) {
          const seatId = formatSeatId(side, row, col);
          if (!occupiedSeats.has(seatId)) {
            stats[side].available += 1;
          }
          if (selectedSet.has(seatId)) {
            stats[side].selected += 1;
          }
        }
      }
    }

    return stats;
  }, [activeRows, occupiedSeats, selectedSet]);

  const totalZoneAvailable =
    wingStats.kiri.available + wingStats.kanan.available;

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
        `Sudah memilih ${targetCount} kursi. Klik kursi terpilih atau tombol Lepas untuk mengganti.`
      );
      return;
    }

    onChange([...selectedSeatIds, seatId]);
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

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-sm font-semibold text-[#0A0010] tabular-nums">
            Kursi dipilih: {selectedSeatIds.length} / {targetCount}
          </span>
          {onRefreshSeats && (
            <button
              type="button"
              onClick={onRefreshSeats}
              disabled={loadingSeats || refreshingSeats}
              className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[#D5CEDB] bg-white hover:border-[#8A00B8] text-xs font-semibold text-[#1A0B22] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-55 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${
                  refreshingSeats ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              />
              <span>{refreshingSeats ? "Memuat..." : "Perbarui Kursi"}</span>
            </button>
          )}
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

      {/* Legenda status kursi (bentuk + kode + label teks, bukan warna saja) */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-[#6B5B75] py-3 border-y border-[#E9E6EC]">
        <div className="inline-flex items-center gap-2">
          <span
            className={`px-2 h-6 rounded border bg-white inline-flex items-center justify-center text-[11px] font-semibold text-[#1A0B22] tabular-nums ${
              tier === "vip" ? "border-[#9B793E]" : "border-[#C8BDD3]"
            }`}
            aria-hidden="true"
          >
            B{tier === "vip" ? "1·01" : "3·01"}
          </span>
          <span>Tersedia ({tier === "vip" ? "VIP" : "Reguler"})</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className={`px-2 h-6 rounded text-white inline-flex items-center justify-center gap-1 text-[11px] font-semibold ${
              tier === "vip" ? "bg-[#9B793E]" : "bg-[#8A00B8]"
            }`}
            aria-hidden="true"
          >
            <Check className="w-3 h-3" />
            <span>Dipilih</span>
          </span>
          <span>Pilihan Anda</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className="px-2 h-6 rounded border border-[#E9E6EC] bg-[#E9E6EC] text-[#6B5B75] inline-flex items-center justify-center gap-1 text-[11px]"
            aria-hidden="true"
          >
            <X className="w-3 h-3" />
            <span>Terisi</span>
          </span>
          <span>Sudah Dipesan</span>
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
          {/* Orientasi Panggung & Zona Depan */}
          <div className="space-y-2">
            <div className="border-y border-[#0A0010]/20 bg-white py-3 text-center">
              <p className="text-xs sm:text-sm font-semibold tracking-[0.2em] text-[#0A0010]">
                {CONTENT.rsvp.seats.stageLabel}
              </p>
            </div>
            {tier === "reguler" && (
              <p className="text-center text-xs text-[#9B793E] font-medium py-1.5 border-b border-dashed border-[#D6B87A]/70">
                {CONTENT.rsvp.seats.vipZoneOrientation}
              </p>
            )}
          </div>

          {/* Pemilih Sayap Kiri / Sayap Kanan (Fokus 1 sayap penuh agar tombol besar & jelas di semua layar) */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[#E9E6EC]/75 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveWing("kiri")}
              className={`min-h-[48px] px-3 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-2 ${
                activeWing === "kiri"
                  ? "bg-white text-[#0A0010] shadow-xs"
                  : "text-[#6B5B75] hover:text-[#1A0B22]"
              }`}
            >
              <span>{CONTENT.rsvp.seats.leftWingLabel}</span>
              <span className="font-normal text-[#6B5B75] tabular-nums">
                ({wingStats.kiri.available} sisa
                {wingStats.kiri.selected > 0
                  ? ` · ${wingStats.kiri.selected} dipilih`
                  : ""}
                )
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveWing("kanan")}
              className={`min-h-[48px] px-3 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-2 ${
                activeWing === "kanan"
                  ? "bg-white text-[#0A0010] shadow-xs"
                  : "text-[#6B5B75] hover:text-[#1A0B22]"
              }`}
            >
              <span>{CONTENT.rsvp.seats.rightWingLabel}</span>
              <span className="font-normal text-[#6B5B75] tabular-nums">
                ({wingStats.kanan.available} sisa
                {wingStats.kanan.selected > 0
                  ? ` · ${wingStats.kanan.selected} dipilih`
                  : ""}
                )
              </span>
            </button>
          </div>

          {/* Keterangan Arah Lorong & Baris */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5B75] px-1">
            <span>
              Menampilkan:{" "}
              <strong className="text-[#0A0010]">
                {activeWing === "kiri"
                  ? CONTENT.rsvp.seats.leftWingLabel
                  : CONTENT.rsvp.seats.rightWingLabel}
              </strong>{" "}
              ({tier === "vip" ? `Baris 1–${VIP_MAX_ROW}` : `Baris ${VIP_MAX_ROW + 1}–${ROWS_PER_SIDE}`}, masing-masing 10 kursi)
            </span>
            <span className="hidden sm:inline">
              {activeWing === "kiri"
                ? "Kursi 1 di tepi kiri → Kursi 10 dekat lorong tengah"
                : "Kursi 1 dekat lorong tengah → Kursi 10 di tepi kanan"}
            </span>
          </div>

          {/* Header nomor kolom pada layar tablet/desktop */}
          <div className="hidden sm:flex items-center gap-3 px-1">
            <div className="w-24 shrink-0 text-xs font-semibold text-[#6B5B75]">
              Baris
            </div>
            <div className="grid grid-cols-10 gap-2 flex-1 text-center text-xs font-medium text-[#6B5B75] tabular-nums">
              {COLS.map((col) => (
                <span key={`col-head-${col}`}>No. {col}</span>
              ))}
            </div>
          </div>

          {/* Deretan kursi zona aktif berukuran besar & berlabel jelas */}
          <div className="space-y-3">
            {activeRows.map((row) => (
              <div
                key={`${activeWing}-row-${row}`}
                className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 py-2 border-b border-[#E9E6EC]/80 last:border-b-0"
              >
                <div className="sm:w-24 shrink-0 flex items-baseline justify-between sm:block">
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      tier === "vip" ? "text-[#9B793E]" : "text-[#0A0010]"
                    }`}
                  >
                    Baris {row}
                  </span>
                  <span className="sm:block text-[11px] text-[#6B5B75]">
                    {tier === "vip" ? "Zona VIP" : "Zona Reguler"}
                  </span>
                </div>

                {/* 5 kolom di ponsel (2 sub-baris rapi tanpa geser samping) & 10 kolom di desktop */}
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 flex-1">
                  {COLS.map((col) => {
                    const seatId = formatSeatId(activeWing, row, col);
                    const shortCode = formatShortSeatCode(seatId);
                    const isOccupied = occupiedSeats.has(seatId);
                    const isSelected = selectedSet.has(seatId);

                    let stateClass = "";
                    if (isOccupied) {
                      stateClass =
                        "border border-[#E9E6EC] bg-[#E9E6EC] text-[#6B5B75]/75 cursor-not-allowed";
                    } else if (isSelected) {
                      stateClass =
                        tier === "vip"
                          ? "border-2 border-[#7A5B21] bg-[#9B793E] text-white font-semibold cursor-pointer shadow-xs"
                          : "border-2 border-[#3B0052] bg-[#8A00B8] text-white font-semibold cursor-pointer shadow-xs";
                    } else {
                      stateClass =
                        tier === "vip"
                          ? "border border-[#9B793E]/70 bg-white text-[#0A0010] hover:border-[#9B793E] hover:bg-[#9B793E]/10 cursor-pointer"
                          : "border border-[#C8BDD3] bg-white text-[#1A0B22] hover:border-[#8A00B8] hover:bg-[#8A00B8]/8 cursor-pointer";
                    }

                    return (
                      <button
                        key={seatId}
                        type="button"
                        disabled={isOccupied}
                        onClick={() => handleSeatClick(seatId)}
                        aria-pressed={isSelected}
                        aria-label={`${formatSeatLabel(seatId)} — ${
                          isOccupied
                            ? "Sudah terisi"
                            : isSelected
                            ? "Dipilih"
                            : "Tersedia"
                        }`}
                        className={`min-h-[48px] px-1.5 py-1.5 rounded-lg text-xs font-semibold tabular-nums flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8A00B8] ${stateClass}`}
                      >
                        {isOccupied ? (
                          <>
                            <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="text-[10px] font-normal">Terisi</span>
                          </>
                        ) : isSelected ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{shortCode}</span>
                          </>
                        ) : (
                          <span>{shortCode}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {tier === "vip" && (
            <p className="text-center text-xs text-[#6B5B75] pt-1">
              {CONTENT.rsvp.seats.regulerBehindOrientation}
            </p>
          )}
        </div>
      )}

      {/* Ringkasan terperinci kursi yang dipilih */}
      <div className="pt-4 border-t border-[#E9E6EC] space-y-2.5">
        <p className="text-sm font-semibold text-[#1A0B22]">
          Rincian kursi terpilih:
        </p>
        {selectedSeatIds.length === 0 ? (
          <p className="text-sm text-[#6B5B75]">{CONTENT.rsvp.seats.selectedEmpty}</p>
        ) : (
          <ul className="divide-y divide-[#E9E6EC] border-y border-[#E9E6EC] bg-white rounded-lg">
            {selectedSeatIds.map((seatId, idx) => (
              <li
                key={`selected-${seatId}`}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[#0A0010] tabular-nums">
                    {idx + 1}.{" "}
                  </span>
                  <span className="font-medium text-[#8A00B8] tabular-nums">
                    {formatSeatLabel(seatId)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleSeatClick(seatId)}
                  className="min-h-[44px] px-2.5 text-xs font-semibold text-[#6B5B75] hover:text-red-700 cursor-pointer shrink-0"
                >
                  Lepas
                </button>
              </li>
            ))}
          </ul>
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
