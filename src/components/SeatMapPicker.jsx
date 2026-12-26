import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Check, Loader2, Lock, RefreshCw, X } from "lucide-react";
import { CONTENT } from "../config/content";
import {
  formatSeatId,
  formatSeatLabel,
  getSeatCellKind,
  getSeatZoneTier,
  getSectionRowUnlockState,
  OVERFLOW_START_ROW,
  RECOMMENDED_MAX_ROW,
  SEAT_SECTIONS,
  TOTAL_PANITIA_SEATS,
  TOTAL_RECOMMENDED_SEATS,
  TOTAL_ROWS,
  TOTAL_VIP_SEATS,
} from "../utils/seats";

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
 * Denah interaktif 4 blok (7 - 7 - 6 - 7) tanpa pilar dengan gambar panggung:
 * - Zona utama 300 kursi (Baris 1-12): 39 VIP + 56 Panitia & Pengisi + 205 Reguler.
 * - Pembukaan baris reguler bertahap dari depan: 4 baris awal per blok, +2 baris setiap 80% terisi.
 * - Baris 13-18 otomatis terbuka saat seluruh kursi Reguler pada area 300 terisi penuh.
 */
export default function SeatMapPicker({
  targetCount,
  selectedSeatIds,
  onChange,
  onToggleSeat = null,
  occupiedSeats,
  loadingSeats,
  loadError = "",
  refreshingSeats = false,
  onRefreshSeats = null,
  error,
}) {
  const [selectionHint, setSelectionHint] = useState("");

  const selectedSet = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);

  const {
    sectionStats,
    recommendedAvailable,
    openRecommendedAvailable,
    overflowAvailable,
    openOverflowAvailable,
  } = useMemo(() => {
    const stats = {};
    let recAvailSum = 0;
    let openRecAvailSum = 0;
    let overAvailSum = 0;
    let openOverAvailSum = 0;

    for (const section of SEAT_SECTIONS) {
      const recUnlock = getSectionRowUnlockState(
        section.id,
        "recommended",
        occupiedSeats
      );
      const overUnlock = getSectionRowUnlockState(
        section.id,
        "overflow",
        occupiedSeats
      );

      let recAvail = 0;
      let openRecAvail = 0;
      let recSelected = 0;
      let overAvail = 0;
      let openOverAvail = 0;
      let overSelected = 0;

      for (let row = 1; row <= TOTAL_ROWS; row += 1) {
        const zone = getSeatZoneTier(row);
        const isRowUnlocked =
          zone === "recommended"
            ? recUnlock.unlockedRows.has(row)
            : overUnlock.unlockedRows.has(row);

        for (let col = 1; col <= section.cols; col += 1) {
          if (getSeatCellKind(section.id, row, col) !== "reguler") continue;
          const seatId = formatSeatId(section.id, row, col);
          const isOcc = occupiedSeats.has(seatId);
          const isSel = selectedSet.has(seatId);

          if (zone === "recommended") {
            if (!isOcc) {
              recAvail += 1;
              if (isRowUnlocked) openRecAvail += 1;
            }
            if (isSel) recSelected += 1;
          } else {
            if (!isOcc) {
              overAvail += 1;
              if (isRowUnlocked) openOverAvail += 1;
            }
            if (isSel) overSelected += 1;
          }
        }
      }

      stats[section.id] = {
        recommendedAvailable: recAvail,
        openRecommendedAvailable: openRecAvail,
        recommendedSelected: recSelected,
        recommendedUnlock: recUnlock,
        overflowAvailable: overAvail,
        openOverflowAvailable: openOverAvail,
        overflowSelected: overSelected,
        overflowUnlock: overUnlock,
      };
      recAvailSum += recAvail;
      openRecAvailSum += openRecAvail;
      overAvailSum += overAvail;
      openOverAvailSum += openOverAvail;
    }

    return {
      sectionStats: stats,
      recommendedAvailable: recAvailSum,
      openRecommendedAvailable: openRecAvailSum,
      overflowAvailable: overAvailSum,
      openOverflowAvailable: openOverAvailSum,
    };
  }, [occupiedSeats, selectedSet]);

  const isOverflowUnlocked = recommendedAvailable === 0;
  const totalSelectableAvailable = isOverflowUnlocked
    ? openOverflowAvailable
    : openRecommendedAvailable;
  const totalZoneRemaining = isOverflowUnlocked
    ? overflowAvailable
    : recommendedAvailable;

  // Jika baris tambahan terkunci atau kursi kembali terkunci, lepas pilihan yang tidak valid
  useEffect(() => {
    if (loadingSeats || selectedSeatIds.length === 0) {
      return;
    }
    const filtered = selectedSeatIds.filter((seatId) => {
      const parts = String(seatId).split("-");
      const code = parts[0];
      const row = Number(parts[1]);
      if (!code || !Number.isInteger(row)) return false;
      const sectionId = code.toLowerCase();
      const stat = sectionStats[sectionId];
      if (!stat) return false;
      const zone = getSeatZoneTier(row);
      if (zone === "overflow" && !isOverflowUnlocked) return false;
      const unlockState =
        zone === "recommended" ? stat.recommendedUnlock : stat.overflowUnlock;
      return unlockState.unlockedRows.has(row);
    });

    if (filtered.length !== selectedSeatIds.length) {
      onChange(filtered);
    }
  }, [isOverflowUnlocked, loadingSeats, onChange, sectionStats, selectedSeatIds]);

  function isRegulerRowUnlocked(sectionId, row) {
    const stat = sectionStats[sectionId];
    if (!stat) return true;
    const zone = getSeatZoneTier(row);
    const unlockState =
      zone === "recommended" ? stat.recommendedUnlock : stat.overflowUnlock;
    return unlockState.unlockedRows.has(row);
  }

  function handleSeatClick(seatId) {
    const normalizedId = String(seatId || "").trim().toUpperCase();
    setSelectionHint("");
    if (!normalizedId || occupiedSeats.has(normalizedId)) return;

    if (onToggleSeat) {
      const result = onToggleSeat(normalizedId, targetCount);
      if (result === "limit_reached") {
        setSelectionHint(
          `Sudah memilih ${targetCount} kursi. Klik kursi terpilih atau tombol Lepas untuk mengganti.`
        );
      }
      return;
    }

    const deduped = Array.from(
      new Set(
        selectedSeatIds.map((id) => String(id || "").trim().toUpperCase()).filter(Boolean)
      )
    );

    if (deduped.includes(normalizedId)) {
      onChange(deduped.filter((id) => id !== normalizedId));
      return;
    }

    if (targetCount === 1) {
      onChange([normalizedId]);
      return;
    }

    if (deduped.length >= targetCount) {
      setSelectionHint(
        `Sudah memilih ${targetCount} kursi. Klik kursi terpilih atau tombol Lepas untuk mengganti.`
      );
      return;
    }

    onChange([...deduped, normalizedId]);
  }

  function renderSeatCell(section, row, col) {
    const kind = getSeatCellKind(section.id, row, col);

    if (kind === "empty") {
      return (
        <div
          key={`${section.id}-${row}-${col}-empty`}
          aria-hidden="true"
          className="h-10 lg:h-9"
        />
      );
    }

    if (kind === "vip") {
      return (
        <div
          key={`${section.id}-${row}-${col}-vip`}
          title={`${section.label} (${section.positionLabel}) · Baris ${row} · Kursi ${col} — Khusus VIP`}
          aria-label={`${section.label} Baris ${row} Kursi ${col} — Area VIP`}
          className="h-10 lg:h-9 rounded border border-[#D97706]/50 bg-[#F59E0B]/20 text-[#92400E] flex items-center justify-center text-[10px] font-semibold select-none cursor-not-allowed"
        >
          VIP
        </div>
      );
    }

    if (kind === "panitia") {
      return (
        <div
          key={`${section.id}-${row}-${col}-panitia`}
          title={`${section.label} (${section.positionLabel}) · Baris ${row} · Kursi ${col} — Khusus Panitia & Pengisi`}
          aria-label={`${section.label} Baris ${row} Kursi ${col} — Area Panitia & Pengisi`}
          className="h-10 lg:h-9 rounded border border-[#059669]/45 bg-[#10B981]/20 text-[#065F46] flex items-center justify-center text-[10px] font-semibold select-none cursor-not-allowed"
        >
          P
        </div>
      );
    }

    const seatId = formatSeatId(section.id, row, col);
    const isRowUnlocked = isRegulerRowUnlocked(section.id, row);

    if (!isRowUnlocked) {
      return (
        <div
          key={seatId}
          title={`${formatSeatLabel(seatId)} — Terkunci sementara (terbuka otomatis saat 80% baris di depannya terisi)`}
          aria-label={`${formatSeatLabel(seatId)} — Terkunci sementara`}
          className="h-10 lg:h-9 rounded border border-dashed border-[#D8D0E0] bg-[#F5F2F8] text-[#9A8CA8] flex items-center justify-center select-none cursor-not-allowed"
        >
          <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
        </div>
      );
    }

    const isOccupied = occupiedSeats.has(seatId);
    const isSelected = selectedSet.has(seatId);

    let stateClass =
      "border border-[#C8BDD3] bg-white text-[#1A0B22] hover:border-[#8A00B8] hover:bg-[#8A00B8]/8 cursor-pointer";
    if (isOccupied) {
      stateClass =
        "border border-[#E9E6EC] bg-[#E9E6EC] text-[#6B5B75]/75 cursor-not-allowed";
    } else if (isSelected) {
      stateClass =
        "border-2 border-[#3B0052] bg-[#8A00B8] text-white font-semibold cursor-pointer shadow-xs";
    }

    return (
      <button
        key={seatId}
        type="button"
        disabled={isOccupied}
        onClick={() => handleSeatClick(seatId)}
        title={`${formatSeatLabel(seatId)} — ${
          isOccupied ? "Sudah terisi" : isSelected ? "Dipilih" : "Tersedia"
        }`}
        aria-pressed={isSelected}
        aria-label={`${formatSeatLabel(seatId)} — ${
          isOccupied ? "Sudah terisi" : isSelected ? "Dipilih" : "Tersedia"
        }`}
        className={`h-10 lg:h-9 rounded text-[11px] font-semibold tabular-nums flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8A00B8] ${stateClass}`}
      >
        {isOccupied ? (
          <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : isSelected ? (
          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <span>{col}</span>
        )}
      </button>
    );
  }

  function renderMapRows(rowList) {
    return rowList.map((row) => (
      <div key={`map-row-${row}`} className="flex items-center gap-3 lg:gap-4">
        <div className="sticky left-0 z-10 bg-[#FBF8FD] w-8 pr-1.5 shrink-0 text-right text-xs font-semibold text-[#6B5B75] tabular-nums">
          {row}
        </div>
        {SEAT_SECTIONS.map((section) => (
          <div
            key={`map-${section.id}-${row}`}
            className={`${getSectionFlexClass(section.cols)} grid ${getSectionGridClass(
              section.cols
            )} gap-1`}
          >
            {Array.from({ length: section.cols }, (_, idx) =>
              renderSeatCell(section, row, idx + 1)
            )}
          </div>
        ))}
      </div>
    ));
  }

  return (
    <div className="pt-8 border-t border-[#E9E6EC] space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] text-[#9B793E] mb-1">
            {CONTENT.welcome.tierRegulerLabel}
          </p>
          <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0A0010] tracking-tight">
            {CONTENT.rsvp.seats.sectionTitle}
          </h3>
          {CONTENT.rsvp.seats.regulerHelper && (
            <p className="mt-1.5 text-sm text-[#6B5B75] leading-relaxed max-w-2xl">
              {CONTENT.rsvp.seats.regulerHelper}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-sm font-semibold text-[#0A0010] tabular-nums">
            Kursi dipilih: {selectedSeatIds.length} / {targetCount}
            {selectedSeatIds.length < targetCount && (
              <span className="ml-1.5 text-xs font-medium text-[#8A00B8]">
                (kurang {targetCount - selectedSeatIds.length})
              </span>
            )}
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

      {loadError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span>{loadError}</span>
          {onRefreshSeats && (
            <button
              type="button"
              onClick={onRefreshSeats}
              disabled={refreshingSeats}
              className="min-h-[40px] px-3.5 py-1.5 rounded-md border border-red-300 bg-white hover:bg-red-100 text-xs font-semibold text-red-800 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {refreshingSeats ? "Memuat ulang..." : "Muat Ulang Kursi"}
            </button>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {!error && !loadingSeats && !loadError && selectedSeatIds.length < targetCount && targetCount > 1 && (
        <div
          role="status"
          className="rounded-lg border border-[#8A00B8]/25 bg-[#FBF8FD] px-4 py-2.5 text-xs sm:text-sm text-[#3B0052] tabular-nums"
        >
          Anda mendaftarkan <strong>{targetCount} orang</strong> — wajib memilih{" "}
          <strong>{targetCount} kursi</strong> (saat ini masih kurang{" "}
          <strong>{targetCount - selectedSeatIds.length} kursi</strong>).
        </div>
      )}

      {/* Ringkasan Kapasitas Total 300 Kursi */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 border-y border-[#E9E6EC]">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#6B5B75]">
            Total Kursi
          </p>
          <p className="mt-0.5 font-serif text-xl sm:text-2xl font-semibold text-[#0A0010] tabular-nums">
            {TOTAL_RECOMMENDED_SEATS} Kursi{" "}
            <span className="font-sans text-xs font-normal text-[#6B5B75]">
              · 4 Blok (7 – 7 – 6 – 7)
            </span>
          </p>
        </div>

        <p className="text-xs sm:text-sm text-[#6B5B75] tabular-nums">
          Kursi terbuka saat ini:{" "}
          <strong className="text-[#8A00B8]">{totalSelectableAvailable}</strong>
        </p>
      </div>

      {/* Legenda status kursi & zona ruangan (tanpa pilar) */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs sm:text-sm text-[#6B5B75] pb-3 border-b border-[#E9E6EC]">
        <div className="inline-flex items-center gap-2">
          <span
            className="px-2 h-6 rounded border border-[#C8BDD3] bg-white inline-flex items-center justify-center text-[11px] font-semibold text-[#1A0B22] tabular-nums"
            aria-hidden="true"
          >
            1
          </span>
          <span>Tersedia</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className="px-2 h-6 rounded bg-[#8A00B8] text-white inline-flex items-center justify-center gap-1 text-[11px] font-semibold"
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

        <div className="inline-flex items-center gap-2">
          <span
            className="px-2 h-6 rounded border border-dashed border-[#D8D0E0] bg-[#F5F2F8] text-[#9A8CA8] inline-flex items-center justify-center gap-1 text-[11px]"
            aria-hidden="true"
          >
            <Lock className="w-3 h-3" />
          </span>
          <span>Terkunci (buka bertahap)</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className="px-2 h-6 rounded border border-[#D97706]/50 bg-[#F59E0B]/20 text-[#92400E] inline-flex items-center justify-center text-[11px] font-semibold"
            aria-hidden="true"
          >
            VIP
          </span>
          <span>VIP ({TOTAL_VIP_SEATS})</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <span
            className="px-2 h-6 rounded border border-[#059669]/45 bg-[#10B981]/20 text-[#065F46] inline-flex items-center justify-center text-[11px] font-semibold"
            aria-hidden="true"
          >
            P
          </span>
          <span>Panitia &amp; Pengisi ({TOTAL_PANITIA_SEATS})</span>
        </div>
      </div>

      {loadingSeats ? (
        <div className="py-12 flex items-center justify-center gap-2.5 text-sm text-[#6B5B75]">
          <Loader2 className="w-4 h-4 animate-spin text-[#8A00B8]" aria-hidden="true" />
          <span>{CONTENT.rsvp.seats.loadingLabel}</span>
        </div>
      ) : isOverflowUnlocked && totalZoneRemaining === 0 ? (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {CONTENT.rsvp.seats.zoneFullMessage}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-1 text-center text-xs text-[#6B5B75]">
            <p>{CONTENT.rsvp.seats.vipZoneOrientation}</p>
            <p className="text-[#3B0052] font-medium">
              {CONTENT.rsvp.seats.progressiveRowNotice}
            </p>
          </div>

          {!isOverflowUnlocked && totalSelectableAvailable < targetCount && (
            <div
              role="status"
              className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900"
            >
              Saat ini tersisa{" "}
              <strong className="tabular-nums">{totalSelectableAvailable}</strong> kursi
              terbuka (Anda membutuhkan{" "}
              <strong className="tabular-nums">{targetCount}</strong> kursi).
            </div>
          )}

          {isOverflowUnlocked && (
            <div
              role="status"
              className="rounded-lg border border-[#8A00B8]/25 bg-[#FBF8FD] px-4 py-3 text-xs sm:text-sm text-[#3B0052]"
            >
              Kursi area utama telah terisi penuh. Kursi lanjutan kini telah dibuka bertahap dari depan dan dapat dipilih.
            </div>
          )}

          {/* Petunjuk geser ke samping khusus layar ponsel & tablet */}
          <div className="lg:hidden flex items-center justify-center gap-2 text-xs font-medium text-[#3B0052] bg-[#F3EEF7] border border-[#E2D9EA] rounded-lg px-3 py-2">
            <ArrowLeftRight className="w-4 h-4 text-[#8A00B8] shrink-0" aria-hidden="true" />
            <span>
              Geser denah ke kiri/kanan untuk melihat seluruh Blok 1–4 secara utuh
            </span>
          </div>

          {/* TAMPILAN TERPADU DESKTOP, TABLET & PONSEL (scroll horizontal pada layar sempit) */}
          <div className="overflow-x-auto overscroll-x-contain pb-3">
            <div className="min-w-[1080px] lg:min-w-0 lg:w-full space-y-4">
              {/* Gambar Panggung Sederhana selaras di atas 4 blok */}
              <div aria-label="Gambar Panggung" className="pl-11 lg:pl-12">
                <div className="w-full max-w-2xl mx-auto">
                  <svg
                    viewBox="0 0 640 86"
                    role="img"
                    aria-label="Panggung ibadah di bagian depan ruangan menghadap ke jemaat"
                    className="w-full h-auto block"
                  >
                    {/* Latar panggung & tirai belakang */}
                    <rect
                      x="44"
                      y="6"
                      width="552"
                      height="10"
                      rx="3"
                      fill="#0A0010"
                    />
                    {/* Tangga samping kiri & kanan */}
                    <rect
                      x="56"
                      y="54"
                      width="34"
                      height="14"
                      rx="2"
                      fill="#F3EEF7"
                      stroke="#D5CEDB"
                      strokeWidth="1.2"
                    />
                    <line x1="56" y1="61" x2="90" y2="61" stroke="#D5CEDB" strokeWidth="1" />
                    <rect
                      x="550"
                      y="54"
                      width="34"
                      height="14"
                      rx="2"
                      fill="#F3EEF7"
                      stroke="#D5CEDB"
                      strokeWidth="1.2"
                    />
                    <line x1="550" y1="61" x2="584" y2="61" stroke="#D5CEDB" strokeWidth="1" />

                    {/* Platform panggung melengkung */}
                    <path
                      d="M 88 16 L 552 16 L 552 56 Q 320 82 88 56 Z"
                      fill="#FAF7FC"
                      stroke="#3B0052"
                      strokeOpacity="0.28"
                      strokeWidth="1.5"
                    />
                    {/* Aksen tepi depan emas */}
                    <path
                      d="M 88 56 Q 320 82 552 56"
                      fill="none"
                      stroke="#9B793E"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    {/* Siluet mimbar kecil di tengah */}
                    <rect
                      x="304"
                      y="46"
                      width="32"
                      height="12"
                      rx="2"
                      fill="#8A00B8"
                      fillOpacity="0.16"
                      stroke="#8A00B8"
                      strokeOpacity="0.45"
                      strokeWidth="1.2"
                    />
                    <text
                      x="320"
                      y="37"
                      textAnchor="middle"
                      fill="#0A0010"
                      fontSize="13"
                      fontWeight="700"
                      letterSpacing="4"
                    >
                      {CONTENT.rsvp.seats.stageLabel}
                    </text>
                  </svg>
                </div>
              </div>

              <div className="space-y-2.5">
                {/* Header 4 Blok */}
                <div className="flex items-end gap-3 lg:gap-4">
                  <div className="sticky left-0 z-10 bg-[#FBF8FD] w-8 pr-1.5 shrink-0 text-right text-[11px] font-semibold text-[#6B5B75] pb-1">
                    Brs
                  </div>
                  {SEAT_SECTIONS.map((section) => {
                    const stat = sectionStats[section.id];
                    const openAvailCount = isOverflowUnlocked
                      ? stat.openOverflowAvailable
                      : stat.openRecommendedAvailable;
                    return (
                      <div
                        key={`head-${section.id}`}
                        className={`${getSectionFlexClass(
                          section.cols
                        )} text-center pb-1.5 border-b border-[#E9E6EC]`}
                      >
                        <p className="text-sm font-semibold text-[#0A0010]">
                          {section.label}
                        </p>
                        <p className="text-[11px] text-[#6B5B75] tabular-nums">
                          {section.positionLabel} · {section.cols} kol ·{" "}
                          <span className="font-semibold text-[#8A00B8]">
                            {openAvailCount} terbuka
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Zona Utama 300 Kursi Rekomendasi (Baris 1 - 12) */}
                <div className="space-y-1.5">{renderMapRows(RECOMMENDED_ROWS)}</div>

                {/* Zona Tambahan (Baris 13 - 18): HANYA tampil saat 300 penuh */}
                {isOverflowUnlocked && (
                  <div className="pt-4 mt-3 border-t-2 border-dashed border-[#8A00B8]/30 space-y-2">
                    <div className="flex items-center justify-between pl-11 lg:pl-12 text-xs font-semibold text-[#3B0052]">
                      <span>
                        Area Lanjutan (Baris {OVERFLOW_START_ROW}–{TOTAL_ROWS})
                      </span>
                      <span className="tabular-nums text-[#8A00B8]">
                        {openOverflowAvailable} terbuka
                      </span>
                    </div>
                    <div className="space-y-1.5">{renderMapRows(OVERFLOW_ROWS)}</div>
                  </div>
                )}

                {/* Ringkasan Kapasitas Bawah per Blok */}
                <div className="flex items-center gap-3 lg:gap-4 pt-2 border-t border-[#E9E6EC]">
                  <div
                    className="sticky left-0 z-10 bg-[#FBF8FD] w-8 shrink-0"
                    aria-hidden="true"
                  />
                  {SEAT_SECTIONS.map((section) => {
                    const stat = sectionStats[section.id];
                    const shownSeats = isOverflowUnlocked
                      ? section.recommendedTotalSeats + section.overflowTotalSeats
                      : section.recommendedTotalSeats;
                    const openAvailCount = isOverflowUnlocked
                      ? stat.openOverflowAvailable
                      : stat.openRecommendedAvailable;
                    return (
                      <div
                        key={`foot-${section.id}`}
                        className={`${getSectionFlexClass(
                          section.cols
                        )} text-center text-xs text-[#6B5B75] tabular-nums`}
                      >
                        <span className="font-semibold text-[#0A0010]">
                          {shownSeats}
                        </span>{" "}
                        kursi{" "}
                        <span className="text-[#8A00B8]">({openAvailCount} terbuka)</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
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
