import { useEffect, useState } from "react";
import { CheckCircle2, Download, Loader2, LogOut, Smartphone } from "lucide-react";
import { CONTENT } from "../config/content";
import { EVENT, getDressCodeForTier } from "../config/event";
import {
  buildSafeTicketFilename,
  formatCompanionsSummary,
  generateTicketQrDataUrl,
  getTicketRegistrationCode,
  getTicketSeatLabels,
  getTicketShortUid,
  renderTicketCardPngDataUrl,
  triggerPngDownload,
} from "../utils/ticketGenerator";
import LogoMark from "./LogoMark";
import Reveal from "./Reveal";

const TICKET_THEME_CLASSES = {
  vip: {
    card: "border-[#8B0D14]/35 bg-[#FDF7F7]",
    header: "bg-[#8B0D14] border-b-4 border-[#D6B87A]",
    uidText: "text-[#8B0D14]",
    divider: "border-[#8B0D14]/15",
    tierText: "text-[#8B0D14]",
    seatText: "text-[#8B0D14]",
    qrFrame: "border border-[#8B0D14]/20 bg-white",
    noticeText: "text-[#8B0D14]",
    button: "bg-[#8B0D14] hover:bg-[#6F0A10] focus-visible:outline-[#8B0D14]",
    footerStrip: "bg-[#8B0D14]",
  },
  panitia: {
    card: "border-[#0C2142]/35 bg-[#F5F8FC]",
    header: "bg-[#0C2142] border-b-4 border-[#D6B87A]",
    uidText: "text-[#0C2142]",
    divider: "border-[#0C2142]/15",
    tierText: "text-[#0C2142]",
    seatText: "text-[#0C2142]",
    qrFrame: "border border-[#0C2142]/20 bg-white",
    noticeText: "text-[#0C2142]",
    button: "bg-[#0C2142] hover:bg-[#081730] focus-visible:outline-[#0C2142]",
    footerStrip: "bg-[#0C2142]",
  },
  reguler: {
    card: "border-[#0B3B24]/35 bg-[#F5FAF7]",
    header: "bg-[#0B3B24] border-b-4 border-[#D6B87A]",
    uidText: "text-[#0B3B24]",
    divider: "border-[#0B3B24]/15",
    tierText: "text-[#0B3B24]",
    seatText: "text-[#0B3B24]",
    qrFrame: "border border-[#0B3B24]/20 bg-white",
    noticeText: "text-[#0B3B24]",
    button: "bg-[#0B3B24] hover:bg-[#082C1B] focus-visible:outline-[#0B3B24]",
    footerStrip: "bg-[#0B3B24]",
  },
};

function formatSubmittedAtWita(isoString) {
  if (!isoString) return "";
  try {
    return `${new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoString))} WITA`;
  } catch {
    return "";
  }
}

/**
 * Menampilkan ringkasan konfirmasi kehadiran serta kartu Undangan Digital ber-QR Code
 * dengan logo gereja di tengah, rincian lengkap e-ticket, dan pengingat wajib membawa undangan.
 */
export default function RsvpSummarySection({ session, onSignOut }) {
  const guestName = session?.namaLengkap || "";
  const guestCount = session?.jumlahPeserta || 1;
  const address = session?.alamat || "";
  const phone = session?.nomorHp || "";
  const sourceInfo = session?.sumberUndangan || "";
  const submittedText = formatSubmittedAtWita(session?.submittedAt);
  const isVip = session?.kategoriTamu === "vip";
  const isPanitia = session?.kategoriTamu === "panitia";
  const isNoSeatTier = isVip || isPanitia;
  const tierKey = isVip ? "vip" : isPanitia ? "panitia" : "reguler";
  const ticketTheme = TICKET_THEME_CLASSES[tierKey];
  const tierValue = isVip ? "VIP" : isPanitia ? "Panitia & Pengisi" : "Reguler";
  const dressCodeDisplay = getDressCodeForTier(session?.kategoriTamu);
  const googleEmail = session?.googleEmail || "";
  const restoredFromAccount = Boolean(session?.restoredFromAccount);
  const seatLabels = getTicketSeatLabels(session || {});
  const companionsSummary = formatCompanionsSummary(session || { jumlahPeserta: guestCount });
  const registrationCode = getTicketRegistrationCode(session || { namaLengkap: guestName });
  const shortUid = getTicketShortUid(session || { namaLengkap: guestName });

  const [qrDataUrl, setQrDataUrl] = useState("");
  const [downloadingType, setDownloadingType] = useState("");
  const [downloadNotice, setDownloadNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (!guestName) return;

    generateTicketQrDataUrl(session, 480)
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
    session?.uid,
    guestName,
    address,
    phone,
    isVip,
    isPanitia,
    companionsSummary,
    registrationCode,
    seatLabels.join("|"),
  ]);

  async function handleDownloadTicketCard() {
    if (downloadingType) return;
    setDownloadingType("card");
    setDownloadNotice("");
    try {
      const pngUrl = await renderTicketCardPngDataUrl(session);
      triggerPngDownload(
        pngUrl,
        buildSafeTicketFilename(guestName, "undangan-digital")
      );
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

            {/* Pengingat wajib membawa undangan saat registrasi berlangsung */}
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
                    · {tierValue}
                  </span>
                </div>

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

        {/* Kartu Undangan Digital & QR Code berlogo gereja di pojok kanan atas & tengah QR */}
        <div className={`rounded-xl border overflow-hidden ${ticketTheme.card}`}>
          <div
            className={`text-white px-5 sm:px-8 py-5 flex items-start justify-between gap-4 ${ticketTheme.header}`}
          >
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold tracking-[0.14em] text-[#F3E1B8]">
                {CONTENT.churchName}
              </p>
              <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
                {CONTENT.rsvpSummary.ticketHeading}
              </h3>
              <p className="text-xs sm:text-sm text-white/85 tabular-nums pt-0.5">
                {tierValue} · {CONTENT.rsvpSummary.ticketCodeLabel}:{" "}
                <span className="font-semibold text-[#F3E1B8]">
                  {registrationCode}
                </span>
              </p>
            </div>

            <LogoMark size="md" />
          </div>

          <div className="p-5 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Kolom kiri: QR Code dengan logo gereja di tengah */}
            <div className="md:col-span-5 flex flex-col items-center text-center space-y-3">
              <div
                className={`p-3.5 rounded-lg inline-flex items-center justify-center ${ticketTheme.qrFrame}`}
              >
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code Undangan Digital atas nama ${guestName}`}
                    className="w-52 h-52 sm:w-56 sm:h-56 object-contain"
                  />
                ) : (
                  <div className="w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center text-[#6B5B75]">
                    <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="space-y-1 pt-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B5B75]">
                  Kode Manual (UID)
                </p>
                <p
                  className={`font-mono text-2xl sm:text-[26px] font-bold tracking-[0.22em] tabular-nums select-all ${ticketTheme.uidText}`}
                >
                  {shortUid}
                </p>
              </div>

              <p className="text-xs text-[#6B5B75] max-w-xs leading-relaxed">
                {CONTENT.rsvpSummary.qrScanHint}
              </p>
            </div>

            {/* Kolom kanan: Rincian lengkap e-ticket + tombol unduh */}
            <div className="md:col-span-7 space-y-5">
              <dl
                className={`grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm border-b pb-5 ${ticketTheme.divider}`}
              >
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6B5B75]">Acara</dt>
                  <dd className="font-semibold text-[#0A0010] mt-0.5">
                    {EVENT.title}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#6B5B75]">Tanggal & Waktu</dt>
                  <dd className="font-medium text-[#1A0B22] mt-0.5">
                    {EVENT.dateLabel} · {EVENT.timeLabel}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#6B5B75]">Lokasi</dt>
                  <dd className="font-medium text-[#1A0B22] mt-0.5">
                    <span>
                      {EVENT.locationName || CONTENT.details.cards.locationFallback}
                    </span>
                    {EVENT.address && (
                      <span className="block text-xs text-[#6B5B75] mt-0.5 leading-relaxed">
                        {EVENT.address}
                      </span>
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#6B5B75]">
                    {CONTENT.details.cards.dressCodeLabel}
                  </dt>
                  <dd className="font-medium text-[#1A0B22] mt-0.5">
                    {dressCodeDisplay}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#6B5B75]">Nama Lengkap</dt>
                  <dd className="font-semibold text-[#0A0010] mt-0.5">{guestName}</dd>
                </div>

                <div>
                  <dt className="text-xs text-[#6B5B75]">Tipe Tempat Duduk</dt>
                  <dd className={`font-semibold mt-0.5 ${ticketTheme.tierText}`}>
                    {tierValue}
                  </dd>
                </div>

                {googleEmail && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#6B5B75]">Akun Google</dt>
                    <dd className="font-medium text-[#1A0B22] break-all mt-0.5">
                      {googleEmail}
                    </dd>
                  </div>
                )}

                <div>
                  <dt className="text-xs text-[#6B5B75]">Nomor HP</dt>
                  <dd className="font-medium text-[#1A0B22] tabular-nums mt-0.5">
                    {phone || "-"}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-[#6B5B75]">Jumlah Peserta</dt>
                  <dd className="font-medium text-[#1A0B22] tabular-nums mt-0.5">
                    {guestCount} orang
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6B5B75]">Orang Dibawa</dt>
                  <dd className="font-medium text-[#1A0B22] mt-0.5">
                    {companionsSummary}
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6B5B75]">Alamat</dt>
                  <dd className="font-medium text-[#1A0B22] mt-0.5">
                    {address || "-"}
                  </dd>
                </div>

                {sourceInfo && (
                  <div>
                    <dt className="text-xs text-[#6B5B75]">Sumber Undangan</dt>
                    <dd className="font-medium text-[#1A0B22] mt-0.5">
                      {sourceInfo}
                    </dd>
                  </div>
                )}

                {submittedText && (
                  <div>
                    <dt className="text-xs text-[#6B5B75]">Waktu Konfirmasi</dt>
                    <dd className="font-medium text-[#1A0B22] tabular-nums mt-0.5">
                      {submittedText}
                    </dd>
                  </div>
                )}

                {(!isNoSeatTier || seatLabels.length > 0) && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#6B5B75]">Nomor Kursi</dt>
                    <dd
                      className={`font-semibold tabular-nums mt-1 ${ticketTheme.seatText}`}
                    >
                      {seatLabels.length === 0 ? (
                        "-"
                      ) : seatLabels.length === 1 ? (
                        <p>{seatLabels[0]}</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {seatLabels.map((seat, idx) => (
                            <li key={`${seat}-${idx}`}>
                              {idx + 1}. {seat}
                            </li>
                          ))}
                        </ul>
                      )}
                    </dd>
                  </div>
                )}
              </dl>

              <p
                className={`text-xs sm:text-sm font-medium leading-relaxed ${ticketTheme.noticeText}`}
              >
                {CONTENT.rsvpSummary.registrationNoticeBody}
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleDownloadTicketCard}
                  disabled={Boolean(downloadingType)}
                  className={`min-h-[48px] px-6 py-3 rounded-lg text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-65 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${ticketTheme.button}`}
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
              </div>

              {downloadNotice && (
                <p
                  className={`text-xs sm:text-sm font-medium ${ticketTheme.noticeText}`}
                  role="status"
                >
                  {downloadNotice}
                </p>
              )}
            </div>
          </div>

          <div className={`h-2.5 w-full ${ticketTheme.footerStrip}`} aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
