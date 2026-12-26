import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, Minus, Plus } from "lucide-react";
import { EVENT } from "../config/event";
import { CONTENT } from "../config/content";
import { canonicalizeSeatId, formatSeatLabel } from "../utils/seats";
import { validateRsvpForm } from "../utils/validators";
import {
  AlreadyRegisteredError,
  AuthRequiredError,
  DuplicateFieldError,
  DuplicatePhoneError,
  fetchOccupiedSeatsOnce,
  PermissionDeniedSubmitError,
  QuotaExceededError,
  RsvpValidationError,
  SeatOccupiedError,
  submitRsvpToFirestore,
  subscribeOccupiedSeats,
} from "../lib/rsvpService";
import { clearCachedOccupiedSeats } from "../utils/storage";
import SeatMapPicker from "./SeatMapPicker";

const INITIAL_FORM = {
  namaLengkap: "",
  nomorHp: "",
  alamat: "",
  sumberUndangan: "",
  jumlahPeserta: 1,
  namaPendamping: [],
  kursiIds: [],
  honeypot: "",
};

/**
 * Form RSVP tunggal pada halaman pembuka (WelcomeGate) lengkap dengan
 * pemilihan kursi interaktif VIP/Reguler dan penyimpanan atomik ke Firestore.
 */
export default function RsvpForm({
  kategoriTamu = "reguler",
  authUser = null,
  onSwitchAccount = null,
  leftColumn = null,
  onSuccess,
}) {
  const isVip = kategoriTamu === "vip";
  const isPanitia = kategoriTamu === "panitia";
  const isNoSeatTier = isVip || isPanitia;
  const maxGuests = isNoSeatTier ? EVENT.vipMaxGuests || 100 : EVENT.maxGuests || 3;
  const [form, setForm] = useState(INITIAL_FORM);
  const [guestCountDraft, setGuestCountDraft] = useState("1");
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [occupiedSeats, setOccupiedSeats] = useState(() => new Map());
  const [loadingSeats, setLoadingSeats] = useState(!isNoSeatTier);
  const [seatLoadError, setSeatLoadError] = useState("");
  const [refreshingSeats, setRefreshingSeats] = useState(false);

  const namaRef = useRef(null);
  const hpRef = useRef(null);
  const alamatRef = useRef(null);
  const sourceRef = useRef(null);
  const guestCountRef = useRef(null);
  const companionRefs = useRef([]);
  const seatSectionRef = useRef(null);
  const submittingRef = useRef(false);

  // Sinkronisasi real-time kursi terisi dari Firestore untuk tamu Reguler
  useEffect(() => {
    if (!authUser?.uid || isNoSeatTier) {
      setOccupiedSeats(new Map());
      setSeatLoadError("");
      setLoadingSeats(false);
      return;
    }

    let gotServerData = false;
    let fallbackTimer = null;

    setLoadingSeats(true);
    setSeatLoadError("");
    const unsubscribe = subscribeOccupiedSeats(
      kategoriTamu,
      (occupiedMap, meta) => {
        setOccupiedSeats(occupiedMap);
        if (!meta?.fromCache) {
          gotServerData = true;
          if (fallbackTimer) {
            window.clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          setSeatLoadError("");
          setLoadingSeats(false);
          return;
        }

        // Jangan langsung tampilkan cache lokal lama jika koneksi ke server masih berjalan
        if (!gotServerData && !fallbackTimer) {
          fallbackTimer = window.setTimeout(() => {
            if (!gotServerData) {
              setSeatLoadError(
                "Menampilkan status kursi terakhir tersimpan (belum tersinkron dengan server). Tekan 'Muat Ulang Kursi' untuk memastikan data terbaru."
              );
              setLoadingSeats(false);
            }
          }, 3000);
        }
      },
      () => {
        if (fallbackTimer) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        setSeatLoadError(
          "Gagal memuat status kursi terbaru dari server. Tekan 'Muat Ulang Kursi' agar tidak salah memilih kursi yang sudah terisi."
        );
        setLoadingSeats(false);
      }
    );

    return () => {
      if (fallbackTimer) {
        window.clearTimeout(fallbackTimer);
      }
      unsubscribe();
    };
  }, [authUser?.uid, isNoSeatTier, kategoriTamu]);

  // Deteksi bentrok real-time: lepas HANYA kursi yang baru terisi & beri peringatan jelas
  useEffect(() => {
    if (isNoSeatTier || form.kursiIds.length === 0 || occupiedSeats.size === 0) {
      return;
    }

    const conflicting = form.kursiIds.filter((id) => occupiedSeats.has(id));
    if (conflicting.length === 0) {
      return;
    }

    const conflictMessage = `Kursi ${conflicting
      .map((id) => formatSeatLabel(id))
      .join(", ")} baru saja dipesan tamu lain. Kursi yang bentrok telah dilepas—silakan pilih kursi pengganti.`;

    setForm((prev) => ({
      ...prev,
      kursiIds: prev.kursiIds.filter((id) => !occupiedSeats.has(id)),
    }));
    setErrors((prev) => ({ ...prev, kursiIds: conflictMessage }));
    setSubmitError(conflictMessage);
  }, [isNoSeatTier, occupiedSeats, form.kursiIds]);

  async function handleRefreshSeats() {
    if (!authUser?.uid || isNoSeatTier || refreshingSeats) return;
    setRefreshingSeats(true);
    setSeatLoadError("");
    clearCachedOccupiedSeats();
    try {
      const occupiedMap = await fetchOccupiedSeatsOnce(kategoriTamu, {
        forceRefresh: true,
      });
      setOccupiedSeats(occupiedMap);
    } catch {
      setSeatLoadError(
        "Gagal memperbarui status kursi dari server. Periksa koneksi internet Anda lalu coba lagi."
      );
    } finally {
      setRefreshingSeats(false);
    }
  }

  function handleToggleSeat(rawSeatId, targetCount) {
    const cleaned = String(rawSeatId || "").trim().toUpperCase();
    const seatId = canonicalizeSeatId(cleaned) || cleaned;
    if (!seatId || occupiedSeats.has(seatId)) return "ignored";

    let status = "ok";
    setForm((prev) => {
      const currentSeats = Array.from(
        new Set(
          prev.kursiIds
            .map((id) => {
              const raw = String(id || "").trim().toUpperCase();
              return canonicalizeSeatId(raw) || raw;
            })
            .filter(Boolean)
        )
      );

      if (currentSeats.includes(seatId)) {
        return {
          ...prev,
          kursiIds: currentSeats.filter((id) => id !== seatId),
        };
      }

      if (targetCount === 1) {
        return {
          ...prev,
          kursiIds: [seatId],
        };
      }

      if (currentSeats.length >= targetCount) {
        status = "limit_reached";
        return prev;
      }

      return {
        ...prev,
        kursiIds: [...currentSeats, seatId],
      };
    });

    if (status !== "limit_reached") {
      clearFieldError("kursiIds");
      setSubmitError("");
    }

    return status;
  }

  function clearFieldError(field) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleGuestCountChange(nextCount) {
    const clamped = Math.max(1, Math.min(maxGuests, nextCount));
    setGuestCountDraft(String(clamped));
    setForm((prev) => {
      const targetLen = clamped - 1;
      const updatedCompanions = Array.from(
        { length: targetLen },
        (_, i) => prev.namaPendamping[i] || ""
      );
      const trimmedSeats = isNoSeatTier
        ? []
        : prev.kursiIds.length > clamped
        ? prev.kursiIds.slice(0, clamped)
        : prev.kursiIds;

      return {
        ...prev,
        jumlahPeserta: clamped,
        namaPendamping: updatedCompanions,
        kursiIds: trimmedSeats,
      };
    });
    clearFieldError("jumlahPeserta");
    clearFieldError("namaPendamping");
    clearFieldError("kursiIds");
  }

  function handleVipGuestCountInput(rawValue) {
    const digits = String(rawValue || "").replace(/[^0-9]/g, "");
    setGuestCountDraft(digits);
    if (!digits) return;
    const parsed = Number(digits);
    if (Number.isInteger(parsed) && parsed >= 1) {
      const clamped = Math.min(maxGuests, parsed);
      if (clamped !== parsed) {
        setGuestCountDraft(String(clamped));
      }
      setForm((prev) => {
        const targetLen = clamped - 1;
        const updatedCompanions = Array.from(
          { length: targetLen },
          (_, i) => prev.namaPendamping[i] || ""
        );
        return {
          ...prev,
          jumlahPeserta: clamped,
          namaPendamping: updatedCompanions,
          kursiIds: [],
        };
      });
      clearFieldError("jumlahPeserta");
      clearFieldError("namaPendamping");
    }
  }

  function handleCompanionChange(index, value) {
    setForm((prev) => {
      const nextCompanions = [...prev.namaPendamping];
      nextCompanions[index] = value;
      return { ...prev, namaPendamping: nextCompanions };
    });
    setSubmitError("");

    setErrors((prev) => {
      if (!prev.namaPendamping || !prev.namaPendamping[index]) return prev;
      const nextCompErrors = [...prev.namaPendamping];
      nextCompErrors[index] = "";
      if (!nextCompErrors.some(Boolean)) {
        const next = { ...prev };
        delete next.namaPendamping;
        return next;
      }
      return { ...prev, namaPendamping: nextCompErrors };
    });
  }

  function focusFirstError(validationErrors) {
    if (validationErrors.namaLengkap) {
      namaRef.current?.focus();
      return;
    }
    if (validationErrors.nomorHp) {
      hpRef.current?.focus();
      return;
    }
    if (validationErrors.alamat) {
      alamatRef.current?.focus();
      return;
    }
    if (validationErrors.sumberUndangan) {
      sourceRef.current?.focus();
      return;
    }
    if (validationErrors.jumlahPeserta) {
      guestCountRef.current?.focus();
      return;
    }
    if (validationErrors.namaPendamping) {
      const firstIdx = validationErrors.namaPendamping.findIndex(Boolean);
      if (firstIdx !== -1) {
        companionRefs.current[firstIdx]?.focus();
        return;
      }
    }
    if (validationErrors.kursiIds) {
      seatSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    setSubmitError("");
    if (!isNoSeatTier && loadingSeats) {
      setSubmitError("Mohon tunggu hingga ketersediaan kursi selesai dimuat dari server.");
      seatSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const normalizedSeatIds = Array.from(
      new Set(
        form.kursiIds
          .map((id) => {
            const raw = String(id || "").trim().toUpperCase();
            return canonicalizeSeatId(raw) || raw;
          })
          .filter(Boolean)
      )
    );
    const validationErrors = validateRsvpForm(
      { ...form, kursiIds: isNoSeatTier ? [] : normalizedSeatIds, kategoriTamu },
      maxGuests
    );
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (validationErrors.kursiIds) {
        setSubmitError(validationErrors.kursiIds);
      }
      focusFirstError(validationErrors);
      return;
    }

    const payload = {
      namaLengkap: form.namaLengkap.trim(),
      nomorHp: form.nomorHp.trim(),
      alamat: form.alamat.trim(),
      sumberUndangan: form.sumberUndangan,
      jumlahPeserta: form.jumlahPeserta,
      namaPendamping:
        form.jumlahPeserta > 1
          ? form.namaPendamping.slice(0, form.jumlahPeserta - 1).map((n) => n.trim())
          : [],
      kategoriTamu,
      kursiIds: isNoSeatTier ? [] : normalizedSeatIds,
      honeypot: form.honeypot,
    };

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const savedRecord = await submitRsvpToFirestore(payload);
      if (onSuccess) {
        onSuccess({
          ...payload,
          uid: savedRecord.uid,
          googleEmail: savedRecord.googleEmail,
          kursiLabels: savedRecord.kursiLabels,
        });
      }
    } catch (error) {
      if (error instanceof AlreadyRegisteredError && error.existingRecord) {
        if (onSuccess) {
          onSuccess({
            ...error.existingRecord,
            restoredFromAccount: true,
          });
        }
        return;
      }

      if (error instanceof AuthRequiredError) {
        setSubmitError(error.message);
        return;
      }

      if (error instanceof DuplicatePhoneError) {
        const dupMsg = error.message || CONTENT.rsvp.validation.duplicatePhone;
        setErrors((prev) => ({ ...prev, nomorHp: dupMsg }));
        setSubmitError(dupMsg);
        hpRef.current?.focus();
        return;
      }

      if (error instanceof DuplicateFieldError) {
        if (
          error.field === "namaPendamping" &&
          typeof error.companionIndex === "number"
        ) {
          const targetIdx = error.companionIndex;
          setErrors((prev) => {
            const nextCompErrors = Array.isArray(prev.namaPendamping)
              ? [...prev.namaPendamping]
              : [];
            nextCompErrors[targetIdx] = error.message;
            return { ...prev, namaPendamping: nextCompErrors };
          });
          setSubmitError(error.message);
          companionRefs.current[targetIdx]?.focus();
          return;
        }

        setErrors((prev) => ({ ...prev, [error.field]: error.message }));
        setSubmitError(error.message);
        if (error.field === "namaLengkap") {
          namaRef.current?.focus();
        } else if (error.field === "alamat") {
          alamatRef.current?.focus();
        }
        return;
      }

      if (error instanceof SeatOccupiedError) {
        setOccupiedSeats((prev) => {
          const next = new Map(prev);
          for (const id of error.occupiedSeatIds) {
            next.set(id, { tier: kategoriTamu });
          }
          return next;
        });
        setForm((prev) => ({
          ...prev,
          kursiIds: prev.kursiIds.filter(
            (id) => !error.occupiedSeatIds.includes(id)
          ),
        }));
        setErrors((prev) => ({ ...prev, kursiIds: error.message }));
        setSubmitError(error.message);
        seatSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      if (
        error instanceof RsvpValidationError ||
        error instanceof QuotaExceededError ||
        error instanceof PermissionDeniedSubmitError
      ) {
        setSubmitError(error.message);
        return;
      }

      setSubmitError(CONTENT.rsvp.errorMessage);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const companionCount = Math.max(0, form.jumlahPeserta - 1);
  const idPrefix = "gate-rsvp";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-8 text-left text-[#1A0B22]"
    >
      {/* Honeypot anti-bot */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor={`${idPrefix}-website`}>Website</label>
        <input
          id={`${idPrefix}-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.honeypot}
          onChange={(e) => setForm((prev) => ({ ...prev, honeypot: e.target.value }))}
        />
      </div>

      {/* Bagian atas 2 kolom editorial: Judul/Info di kiri + Identitas di kanan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {leftColumn && (
          <div className="lg:col-span-5 lg:sticky lg:top-10">{leftColumn}</div>
        )}

        <div className={`${leftColumn ? "lg:col-span-7" : "lg:col-span-12"} space-y-6`}>
          {authUser?.email && (
            <div className="pb-4 border-b border-[#E9E6EC] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#6B5B75] min-w-0">
                <span>{CONTENT.welcome.googleActiveAccountLabel} </span>
                <span className="font-semibold text-[#1A0B22] break-all">
                  {authUser.email}
                </span>
              </div>

              {onSwitchAccount && (
                <button
                  type="button"
                  onClick={onSwitchAccount}
                  className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[#D5CEDB] bg-white hover:border-[#8A00B8] text-xs sm:text-sm font-medium text-[#1A0B22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {CONTENT.welcome.googleSwitchAccountButton}
                </button>
              )}
            </div>
          )}

          {/* 1. Nama lengkap */}
          <div>
            <label
              htmlFor={`${idPrefix}-nama`}
              className="block text-sm font-semibold text-[#1A0B22] mb-2"
            >
              {CONTENT.rsvp.fields.fullNameLabel}
            </label>
            <input
              ref={namaRef}
              id={`${idPrefix}-nama`}
              name="namaLengkap"
              type="text"
              required
              autoComplete="name"
              placeholder={CONTENT.rsvp.fields.fullNamePlaceholder}
              value={form.namaLengkap}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, namaLengkap: e.target.value }));
                clearFieldError("namaLengkap");
                setSubmitError("");
              }}
              aria-invalid={Boolean(errors.namaLengkap)}
              aria-describedby={errors.namaLengkap ? `${idPrefix}-err-nama` : undefined}
              className={`w-full min-h-[48px] rounded-lg border bg-white px-4 py-2.5 text-base text-[#1A0B22] placeholder:text-[#6B5B75]/70 transition-colors focus:outline-none focus:ring-2 focus:ring-[#8A00B8]/20 focus:border-[#8A00B8] ${
                errors.namaLengkap ? "border-red-600" : "border-[#D5CEDB]"
              }`}
            />
            {errors.namaLengkap && (
              <p id={`${idPrefix}-err-nama`} className="mt-1.5 text-sm text-red-700" role="alert">
                {errors.namaLengkap}
              </p>
            )}
          </div>

          {/* 2. Nomor HP */}
          <div>
            <label
              htmlFor={`${idPrefix}-hp`}
              className="block text-sm font-semibold text-[#1A0B22] mb-2"
            >
              {CONTENT.rsvp.fields.phoneLabel}
            </label>
            <input
              ref={hpRef}
              id={`${idPrefix}-hp`}
              name="nomorHp"
              type="tel"
              inputMode="tel"
              required
              autoComplete="tel"
              placeholder={CONTENT.rsvp.fields.phonePlaceholder}
              value={form.nomorHp}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, nomorHp: e.target.value }));
                clearFieldError("nomorHp");
                setSubmitError("");
              }}
              aria-invalid={Boolean(errors.nomorHp)}
              aria-describedby={errors.nomorHp ? `${idPrefix}-err-hp` : undefined}
              className={`w-full min-h-[48px] rounded-lg border bg-white px-4 py-2.5 text-base text-[#1A0B22] placeholder:text-[#6B5B75]/70 transition-colors focus:outline-none focus:ring-2 focus:ring-[#8A00B8]/20 focus:border-[#8A00B8] ${
                errors.nomorHp ? "border-red-600" : "border-[#D5CEDB]"
              }`}
            />
            {errors.nomorHp && (
              <p id={`${idPrefix}-err-hp`} className="mt-1.5 text-sm text-red-700" role="alert">
                {errors.nomorHp}
              </p>
            )}
          </div>

          {/* 3. Alamat */}
          <div>
            <label
              htmlFor={`${idPrefix}-alamat`}
              className="block text-sm font-semibold text-[#1A0B22] mb-2"
            >
              {CONTENT.rsvp.fields.addressLabel}
            </label>
            <textarea
              ref={alamatRef}
              id={`${idPrefix}-alamat`}
              name="alamat"
              rows={3}
              required
              autoComplete="street-address"
              placeholder={CONTENT.rsvp.fields.addressPlaceholder}
              value={form.alamat}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, alamat: e.target.value }));
                clearFieldError("alamat");
                setSubmitError("");
              }}
              aria-invalid={Boolean(errors.alamat)}
              aria-describedby={errors.alamat ? `${idPrefix}-err-alamat` : undefined}
              className={`w-full rounded-lg border bg-white px-4 py-3 text-base text-[#1A0B22] placeholder:text-[#6B5B75]/70 transition-colors focus:outline-none focus:ring-2 focus:ring-[#8A00B8]/20 focus:border-[#8A00B8] ${
                errors.alamat ? "border-red-600" : "border-[#D5CEDB]"
              }`}
            />
            {errors.alamat && (
              <p id={`${idPrefix}-err-alamat`} className="mt-1.5 text-sm text-red-700" role="alert">
                {errors.alamat}
              </p>
            )}
          </div>

          {/* 4. Mengetahui undangan dari mana */}
          <fieldset>
            <legend className="block text-sm font-semibold text-[#1A0B22] mb-2.5">
              {CONTENT.rsvp.fields.sourceLabel}
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              {CONTENT.rsvp.fields.sourceOptions.map((option, idx) => {
                const selected = form.sumberUndangan === option;
                return (
                  <label
                    key={option}
                    className={`min-h-[48px] px-4 py-2.5 rounded-lg border text-sm sm:text-base font-medium flex items-center gap-2.5 cursor-pointer transition-colors ${
                      selected
                        ? "border-[#8A00B8] bg-[#8A00B8]/6 text-[#3B0052]"
                        : "border-[#D5CEDB] bg-white text-[#1A0B22] hover:border-[#8A00B8]/50"
                    }`}
                  >
                    <input
                      ref={idx === 0 ? sourceRef : undefined}
                      type="radio"
                      name={`${idPrefix}-sumberUndangan`}
                      value={option}
                      checked={selected}
                      onChange={() => {
                        setForm((prev) => ({ ...prev, sumberUndangan: option }));
                        clearFieldError("sumberUndangan");
                      }}
                      className="w-4 h-4 accent-[#8A00B8] shrink-0"
                    />
                    <span>{option}</span>
                  </label>
                );
              })}
            </div>
            {errors.sumberUndangan && (
              <p className="mt-1.5 text-sm text-red-700" role="alert">
                {errors.sumberUndangan}
              </p>
            )}
          </fieldset>

          {/* 5. Jumlah peserta (Reguler maks. 3 orang; VIP & Panitia bebas) */}
          <div>
            <label
              htmlFor={`${idPrefix}-jumlah`}
              className="block text-sm font-semibold text-[#1A0B22] mb-1"
            >
              {isNoSeatTier
                ? CONTENT.rsvp.fields.guestCountLabelVip
                : CONTENT.rsvp.fields.guestCountLabel}
            </label>
            <p className="text-xs sm:text-sm text-[#6B5B75] mb-2.5 leading-relaxed">
              {isPanitia
                ? CONTENT.rsvp.fields.guestCountHintPanitia
                : isVip
                ? CONTENT.rsvp.fields.guestCountHintVip
                : CONTENT.rsvp.fields.guestCountHint}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-lg border border-[#D5CEDB] bg-white">
                <button
                  type="button"
                  onClick={() => handleGuestCountChange(form.jumlahPeserta - 1)}
                  disabled={form.jumlahPeserta <= 1}
                  aria-label={CONTENT.rsvp.fields.guestCountDecreaseLabel}
                  className="w-11 h-11 flex items-center justify-center text-[#1A0B22] hover:bg-[#FBF8FD] disabled:opacity-35 disabled:pointer-events-none transition-colors rounded-l-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A00B8] cursor-pointer"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>

                <input
                  ref={guestCountRef}
                  id={`${idPrefix}-jumlah`}
                  type={isNoSeatTier ? "text" : "number"}
                  inputMode="numeric"
                  readOnly={!isNoSeatTier}
                  min={1}
                  max={maxGuests}
                  value={isNoSeatTier ? guestCountDraft : form.jumlahPeserta}
                  onChange={
                    isNoSeatTier
                      ? (e) => handleVipGuestCountInput(e.target.value)
                      : undefined
                  }
                  onBlur={
                    isNoSeatTier
                      ? () => {
                          if (!guestCountDraft || Number(guestCountDraft) < 1) {
                            handleGuestCountChange(1);
                          } else {
                            setGuestCountDraft(String(form.jumlahPeserta));
                          }
                        }
                      : undefined
                  }
                  aria-live="polite"
                  className="w-16 h-11 text-center border-x border-[#E9E6EC] bg-transparent font-semibold text-base text-[#0A0010] tabular-nums focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => handleGuestCountChange(form.jumlahPeserta + 1)}
                  disabled={form.jumlahPeserta >= maxGuests}
                  aria-label={CONTENT.rsvp.fields.guestCountIncreaseLabel}
                  className="w-11 h-11 flex items-center justify-center text-[#1A0B22] hover:bg-[#FBF8FD] disabled:opacity-35 disabled:pointer-events-none transition-colors rounded-r-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A00B8] cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <span className="text-xs sm:text-sm font-medium text-[#6B5B75] tabular-nums">
                {companionCount === 0
                  ? "1 orang (Anda sendiri)"
                  : isNoSeatTier
                  ? `Total ${form.jumlahPeserta} orang (Anda + ${companionCount} peserta)`
                  : `Total ${form.jumlahPeserta} orang (Anda + ${companionCount} teman)`}
              </span>
            </div>

            <p className="mt-2.5 text-xs sm:text-sm font-medium text-[#3B0052] leading-relaxed">
              {CONTENT.rsvp.fields.guestCountChildrenNote}
            </p>

            {!isNoSeatTier && form.jumlahPeserta >= maxGuests && (
              <p className="mt-2 text-xs sm:text-sm text-[#7A5B21] pt-2 border-t border-[#E9E6EC] leading-relaxed">
                {CONTENT.rsvp.fields.guestCountLimitReached}
              </p>
            )}

            {errors.jumlahPeserta && (
              <p className="mt-1.5 text-sm text-red-700" role="alert">
                {errors.jumlahPeserta}
              </p>
            )}
          </div>

          {/* 6. Input dinamis nama teman / peserta yang ikut hadir */}
          {companionCount > 0 && (
            <div className="pt-4 border-t border-[#E9E6EC] space-y-4">
              <p className="text-sm font-semibold text-[#3B0052]">
                {isNoSeatTier
                  ? CONTENT.rsvp.fields.companionTitleVip
                  : CONTENT.rsvp.fields.companionTitle}
              </p>

              {Array.from({ length: companionCount }).map((_, idx) => {
                const compError = errors.namaPendamping?.[idx];
                const inputId = `${idPrefix}-pendamping-${idx}`;
                return (
                  <div key={inputId}>
                    <label
                      htmlFor={inputId}
                      className="block text-sm font-medium text-[#1A0B22] mb-1.5"
                    >
                      {isNoSeatTier
                        ? CONTENT.rsvp.fields.companionPrefixVip
                        : CONTENT.rsvp.fields.companionPrefix}{" "}
                      {idx + 1}
                    </label>
                    <input
                      ref={(el) => {
                        companionRefs.current[idx] = el;
                      }}
                      id={inputId}
                      type="text"
                      required
                      placeholder={`${
                        isNoSeatTier
                          ? CONTENT.rsvp.fields.companionPlaceholderVip
                          : CONTENT.rsvp.fields.companionPlaceholder
                      }${idx + 1}`}
                      value={form.namaPendamping[idx] || ""}
                      onChange={(e) => handleCompanionChange(idx, e.target.value)}
                      aria-invalid={Boolean(compError)}
                      aria-describedby={compError ? `${idPrefix}-err-comp-${idx}` : undefined}
                      className={`w-full min-h-[48px] rounded-lg border bg-white px-4 py-2.5 text-base text-[#1A0B22] placeholder:text-[#6B5B75]/70 transition-colors focus:outline-none focus:ring-2 focus:ring-[#8A00B8]/20 focus:border-[#8A00B8] ${
                        compError ? "border-red-600" : "border-[#D5CEDB]"
                      }`}
                    />
                    {compError && (
                      <p
                        id={`${idPrefix}-err-comp-${idx}`}
                        className="mt-1.5 text-sm text-red-700"
                        role="alert"
                      >
                        {compError}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bagian bawah: Denah kursi untuk Reguler, atau keterangan area VIP/Panitia tanpa pilih kursi */}
      {!isNoSeatTier ? (
        <div ref={seatSectionRef}>
          <SeatMapPicker
            tier={kategoriTamu}
            targetCount={form.jumlahPeserta}
            selectedSeatIds={form.kursiIds}
            onToggleSeat={handleToggleSeat}
            onChange={(nextSeatIds) => {
              const deduped = Array.from(
                new Set(
                  (Array.isArray(nextSeatIds) ? nextSeatIds : [])
                    .map((id) => {
                      const raw = String(id || "").trim().toUpperCase();
                      return canonicalizeSeatId(raw) || raw;
                    })
                    .filter(Boolean)
                )
              );
              setForm((prev) => ({ ...prev, kursiIds: deduped }));
              clearFieldError("kursiIds");
              setSubmitError("");
            }}
            occupiedSeats={occupiedSeats}
            loadingSeats={loadingSeats}
            loadError={seatLoadError}
            refreshingSeats={refreshingSeats}
            onRefreshSeats={handleRefreshSeats}
            error={errors.kursiIds}
          />
        </div>
      ) : (
        <div className="pt-8 border-t border-[#E9E6EC] space-y-2">
          <p
            className={`text-xs font-semibold tracking-[0.12em] ${
              isPanitia ? "text-[#065F46]" : "text-[#9B793E]"
            }`}
          >
            {isPanitia
              ? CONTENT.welcome.tierPanitiaLabel
              : CONTENT.welcome.tierVipLabel}
          </p>
          <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0A0010] tracking-tight">
            {isPanitia
              ? CONTENT.rsvp.seats.panitiaNoSeatTitle
              : CONTENT.rsvp.seats.vipNoSeatTitle}
          </h3>
          <p className="text-sm text-[#6B5B75] leading-relaxed max-w-2xl">
            {isPanitia
              ? CONTENT.rsvp.seats.panitiaNoSeatBody
              : CONTENT.rsvp.seats.vipNoSeatBody}
          </p>
        </div>
      )}

      {/* Pesan error pengiriman / nomor HP ganda / kursi terisi */}
      {submitError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {!isNoSeatTier &&
        !loadingSeats &&
        form.kursiIds.length !== form.jumlahPeserta && (
          <p className="text-xs sm:text-sm font-medium text-[#3B0052] tabular-nums">
            {form.kursiIds.length < form.jumlahPeserta
              ? `Lengkapi pilihan kursi sebelum mengirim: ${form.kursiIds.length} / ${form.jumlahPeserta} kursi dipilih (kurang ${
                  form.jumlahPeserta - form.kursiIds.length
                } kursi lagi).`
              : `Jumlah kursi (${form.kursiIds.length}) melebihi jumlah peserta (${form.jumlahPeserta}).`}
          </p>
        )}

      <div className="pt-2">
        <button
          type="submit"
          disabled={isSubmitting || (!isNoSeatTier && loadingSeats)}
          className="w-full min-h-[48px] px-6 py-3 rounded-lg bg-[#8A00B8] hover:bg-[#6E0094] text-white font-semibold text-base disabled:opacity-65 disabled:cursor-not-allowed transition-colors duration-200 inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A00B8] cursor-pointer"
        >
          {isSubmitting && (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          )}
          <span>
            {isSubmitting
              ? CONTENT.rsvp.submittingLabel
              : !isNoSeatTier && loadingSeats
              ? "Memuat ketersediaan kursi..."
              : CONTENT.rsvp.submitLabel}
          </span>
        </button>
      </div>
    </form>
  );
}
