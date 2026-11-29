import { useEffect, useState } from "react";
import { CheckCircle2, Download, Loader2, LogOut, QrCode, Smartphone } from "lucide-react";
import { CONTENT } from "../config/content";
import { EVENT } from "../config/event";
import {
  buildSafeTicketFilename,
  generateTicketQrDataUrl,
  getTicketRegistrationCode,
  getTicketSeatLabels,
  renderTicketCardPngDataUrl,
  triggerPngDownload,
} from "../utils/ticketGenerator";
import Reveal from "./Reveal";

/**
 * Menampilkan ringkasan konfirmasi kehadiran, pengingat wajib membawa undangan,
 * serta kartu e-tiket digital ber-QR Code lengkap yang dapat diunduh sebagai PNG ke handphone.
 */
export default function RsvpSummarySection({ session, onSignOut }) {
  const guestName = session?.namaLengkap || "";
  const guestCount = session?.jumlahPeserta || 1;
  const companions = Array.isArray(session?.namaPendamping)
    ? session.namaPendamping.filter(Boolean)
    : [];
  const phone = session?.nomorHp || "";
  const isVip = session?.kategoriTamu === "vip";
  const kategoriLabel = isVip ? "Tamu VIP" : "Tamu Reguler";
  const googleEmail = session?.googleEmail || "";
  const restoredFromAccount = Boolean(session?.restoredFromAccount);
  const seatLabels = getTicketSeatLabels(session || {});
  const registrationCode = getTicketRegistrationCode(session || { namaLengkap: guestName });

  const [qrDataUrl, setQrDataUrl] = useState("");
  const [downloadingType, setDownloadingType] = useState("");
  const [downloadNotice, setDownloadNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (!guestName) return;

    generateTicketQrDataUrl(session, 440)
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl("");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    guestName,
    guestCount,
    phone,
    isVip,
    registrationCode,
    companions.join("|"),
    seatLabels.join("|"),
  ]);

  async function handleDownloadTicketCard() {
    if (downloadingType) return;
    setDownloadingType("card");
    setDownloadNotice("");
    try {
      const pngUrl = await renderTicketCardPngDataUrl(session);
      triggerPngDownload(pngUrl, buildSafeTicketFilename(guestName, "e-tiket"));
      setDownloadNotice(CONTENT.rsvpSummary.downloadSuccessMessage);
    } finally {
      setDownloadingType("");
    }
  }

  async function handleDownloadQrOnly() {
    if (downloadingType) return;
    setDownloadingType("qr");
    setDownloadNotice("");
    try {
      const pngUrl = qrDataUrl || (await generateTicketQrDataUrl(session, 720));
      triggerPngDownload(pngUrl, buildSafeTicketFilename(guestName, "qr-code"));
      setDownloadNotice(CONTENT.rsvpSummary.downloadSuccessMessage);
    } finally {
      setDownloadingType("");
    }
  }

  return (
    <section
      id="rsvp"
      aria-labelledby="rsvp-status-heading"
      className="bg-[#FFFFFF] border-t border-[#E9E6EC] px-5 sm:px-8 lg:px-12 py-16 sm:py-24"
    >
      <div className="max-w-5xl mx-auto space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <Reveal>
              <p className="text-xs sm:text-sm font-semibold tracking-[0.14em] text-[#8A00B8] mb-2">
                {CONTENT.rsvpSummary.kicker}
              </p>
              <h2
                id="rsvp-status-heading"
                className="font-serif font-semibold text-3xl sm:text-4xl text-[#0A0010] tracking-tight text-balance"
              >
                {CONTENT.rsvpSummary.title}
              </h2>
            </Reveal>

            {/* Pengingat wajib membawa undangan / e-tiket untuk registrasi */}
            <div className="rounded-lg border border-[#D5CEDB] bg-[#FBF8FD] p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#3B0052]">
                <Smartphone className="w-4 h-4 shrink-0 text-[#8A00B8]" aria-hidden="true" />
                <span>{CONTENT.rsvpSummary.registrationNoticeTitle}</span>
              </div>
              <p className="text-sm text-[#1A0B22] leading-relaxed">
                {CONTENT.rsvpSummary.registrationNoticeBody}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <Reveal delay={0.05}>
              <div
                role="status"
                aria-live="polite"
                className="border-t border-[#E9E6EC] pt-6 space-y-4"
              >
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#8A00B8]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>
                    {CONTENT.rsvpSummary.guestMetaTemplate
                      .replace("{nama}", guestName)
                      .replace("{jumlah}", String(guestCount))}{" "}
                    · {kategoriLabel}
                  </span>
                </div>

                {seatLabels.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9B793E]">
                      {CONTENT.rsvpSummary.seatHeading}
                    </p>
                    <ul className="space-y-1 text-base font-semibold text-[#0A0010] tabular-nums">
                      {seatLabels.map((label, idx) => (
                        <li key={`summary-seat-${label}-${idx}`}>
                          Kursi {idx + 1}: {label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-base sm:text-lg font-medium text-[#1A0B22] leading-relaxed">
                  {CONTENT.rsvp.successTemplate.replace("{nama}", guestName)}
                </p>

                {restoredFromAccount && (
                  <p className="text-sm text-[#3B0052]">
                    {CONTENT.rsvpSummary.restoredNotice}
                  </p>
                )}

                <div className="pt-3 border-t border-[#E9E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 text-sm text-[#6B5B75]">
                    {googleEmail && (
                      <p>
                        {CONTENT.rsvpSummary.accountLabel}:{" "}
                        <span className="font-medium text-[#1A0B22]">
                          {googleEmail}
                        </span>
                      </p>
                    )}
                    <p>{CONTENT.rsvpSummary.singleFormNote}</p>
                  </div>

                  {googleEmail && onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="min-h-[44px] px-4 py-2 rounded-lg border border-[#D5CEDB] bg-white hover:border-[#8A00B8] text-sm font-medium text-[#1A0B22] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{CONTENT.rsvpSummary.signOutButton}</span>
                    </button>
                  )}
                </div>
              </div>
            </Reveal>
          </div>
        </div>

        {/* Kartu E-Tiket Digital & QR Code Siap Simpan ke Handphone */}
        <div className="rounded-xl border border-[#D5CEDB] bg-[#FBF8FD] overflow-hidden">
          <div className="bg-[#0A0010] text-white px-5 sm:px-8 py-5 border-b-4 border-[#D6B87A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-[#E7CF9B]">
                {CONTENT.churchName}
              </p>
              <h3 className="font-serif text-2xl font-semibold text-white mt-0.5">
                {CONTENT.rsvpSummary.ticketHeading}
              </h3>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#E9E6EC]/70">
                {CONTENT.rsvpSummary.ticketCodeLabel}
              </p>
              <p className="text-base font-semibold text-[#E7CF9B] tabular-nums">
                {registrationCode}
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Kolom kiri: QR Code */}
            <div className="md:col-span-5 flex flex-col items-center text-center space-y-3">
              <div className="p-3.5 rounded-lg bg-white inline-flex items-center justify-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code registrasi atas nama ${guestName}`}
                    className="w-48 h-48 sm:w-52 sm:h-52 object-contain"
                  />
                ) : (
                  <div className="w-48 h-48 sm:w-52 sm:h-52 flex items-center justify-center text-[#6B5B75]">
                    <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                  </div>
                )}
              </div>
              <p className="text-xs text-[#6B5B75] max-w-xs leading-relaxed">
                {CONTENT.rsvpSummary.qrScanHint}
              </p>
            </div>

            {/* Kolom kanan: Rincian lengkap data tamu, posisi kursi & tombol simpan ke HP */}
            <div className="md:col-span-7 space-y-5">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm border-b border-[#E9E6EC] pb-5">
                <div>
                  <dt className="text-xs text-[#6B5B75]">Nama Pendaftar</dt>
                  <dd className="font-semibold text-[#0A0010] mt-0.5">{guestName}</dd>
                </div>

                <div>
                  <dt className="text-xs text-[#6B5B75]">Kategori Undangan</dt>
                  <dd
                    className={`font-semibold mt-0.5 ${
                      isVip ? "text-[#9B793E]" : "text-[#8A00B8]"
                    }`}
                  >
                    {kategoriLabel} ({isVip ? "Baris 1–2" : "Baris 3–15"})
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#6B5B75]">Jumlah & Nama Peserta</dt>
                  <dd className="font-medium text-[#1A0B22] mt-0.5">
                    {guestCount} orang
                    {companions.length > 0 ? ` · Teman: ${companions.join(", ")}` : ""}
                  </dd>
                </div>

                {phone && (
                  <div>
                    <dt className="text-xs text-[#6B5B75]">Nomor HP</dt>
                    <dd className="font-medium text-[#1A0B22] tabular-nums mt-0.5">
                      {phone}
                    </dd>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6B5B75]">Posisi Kursi</dt>
                  <dd className="font-semibold text-[#0A0010] tabular-nums mt-0.5">
                    {seatLabels.length > 0 ? seatLabels.join(" · ") : "-"}
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6B5B75]">Jadwal & Lokasi Acara</dt>
                  <dd className="font-medium text-[#1A0B22] mt-0.5">
                    {EVENT.dateLabel} · {EVENT.timeLabel} —{" "}
                    {EVENT.locationName || CONTENT.details.cards.locationFallback}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleDownloadTicketCard}
                  disabled={Boolean(downloadingType)}
                  className="min-h-[48px] px-5 py-3 rounded-lg bg-[#8A00B8] hover:bg-[#6E0094] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-65 cursor-pointer"
                >
                  {downloadingType === "card" ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {downloadingType === "card"
                      ? CONTENT.rsvpSummary.downloadingLabel
                      : CONTENT.rsvpSummary.downloadPassButton}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadQrOnly}
                  disabled={Boolean(downloadingType)}
                  className="min-h-[48px] px-5 py-3 rounded-lg border border-[#D5CEDB] bg-white hover:border-[#8A00B8] text-[#1A0B22] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-65 cursor-pointer"
                >
                  {downloadingType === "qr" ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{CONTENT.rsvpSummary.downloadQrOnlyButton}</span>
                </button>
              </div>

              {downloadNotice && (
                <p className="text-xs sm:text-sm font-medium text-[#3B0052]" role="status">
                  {downloadNotice}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
