import { CheckCircle2, LogOut } from "lucide-react";
import { CONTENT } from "../config/content";
import Reveal from "./Reveal";

/**
 * Menampilkan ringkasan konfirmasi kehadiran, akun Google terdaftar,
 * dan nomor kursi secara editorial (read-only) pada halaman utama undangan.
 */
export default function RsvpSummarySection({ session, onSignOut }) {
  const guestName = session?.namaLengkap || "";
  const guestCount = session?.jumlahPeserta || 1;
  const kategoriLabel = session?.kategoriTamu === "vip" ? "Tamu VIP" : "Tamu Reguler";
  const googleEmail = session?.googleEmail || "";
  const restoredFromAccount = Boolean(session?.restoredFromAccount);
  const seatLabels = Array.isArray(session?.kursiLabels)
    ? session.kursiLabels
    : [];

  return (
    <section
      id="rsvp"
      aria-labelledby="rsvp-status-heading"
      className="bg-[#FFFFFF] border-t border-[#E9E6EC] px-5 sm:px-8 lg:px-12 py-16 sm:py-24"
    >
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5">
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
                  <div className="pt-2 space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9B793E]">
                      {CONTENT.rsvpSummary.seatHeading}
                    </p>
                    <p className="text-base font-semibold text-[#0A0010] tabular-nums">
                      {seatLabels.join(" · ")}
                    </p>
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
      </div>
    </section>
  );
}
