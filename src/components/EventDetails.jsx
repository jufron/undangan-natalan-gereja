import { useRef } from "react";
import { ExternalLink, MapPin, Navigation } from "lucide-react";
import { EVENT, getDressCodeForTier } from "../config/event";
import { CONTENT } from "../config/content";
import ParallaxLayer from "./ParallaxLayer";
import Reveal from "./Reveal";
import {
  ChristmasTreeIcon,
  ChurchIcon,
  PineTreeIcon,
  StarOfBethlehem,
} from "./ChristmasOrnaments";

export default function EventDetails({ kategoriTamu = "reguler" }) {
  const sectionRef = useRef(null);
  const isPanitia = String(kategoriTamu || "").trim().toLowerCase() === "panitia";
  const dressCodeDisplay = getDressCodeForTier(kategoriTamu);
  const detailsNote = CONTENT.details.note.replace(
    "{dressCode}",
    dressCodeDisplay
  );
  const hasLocationName = Boolean(EVENT.locationName && EVENT.locationName.trim());
  const hasAddress = Boolean(EVENT.address && EVENT.address.trim());
  const hasMapsEmbed = Boolean(EVENT.mapsEmbedUrl && EVENT.mapsEmbedUrl.trim());
  const hasMapsUrl = Boolean(EVENT.mapsUrl && EVENT.mapsUrl.trim());
  const hasDirectionsUrl = Boolean(
    EVENT.mapsDirectionsUrl && EVENT.mapsDirectionsUrl.trim()
  );

  const locationDisplay = hasLocationName
    ? EVENT.locationName.trim()
    : CONTENT.details.cards.locationFallback;

  return (
    <section
      ref={sectionRef}
      id="detail"
      aria-labelledby="details-heading"
      className="relative bg-[#FBF8FD] px-5 sm:px-8 lg:px-12 py-16 sm:py-24 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <ParallaxLayer
          targetRef={sectionRef}
          range={[-20, 20]}
          className="absolute top-6 right-4 sm:right-12 text-[#9B793E] opacity-30"
        >
          <StarOfBethlehem className="w-20 h-20 sm:w-24 sm:h-24" />
        </ParallaxLayer>

        <ParallaxLayer
          targetRef={sectionRef}
          range={[16, -16]}
          className="hidden lg:block absolute bottom-12 left-6 text-[#9B793E] opacity-20"
        >
          <ChristmasTreeIcon className="w-14 h-14" />
        </ParallaxLayer>

        <ParallaxLayer
          targetRef={sectionRef}
          range={[-14, 14]}
          className="hidden lg:block absolute top-16 left-1/3 text-[#9B793E] opacity-15"
        >
          <PineTreeIcon className="w-12 h-12" />
        </ParallaxLayer>
      </div>

      <div className="relative z-10 max-w-5xl mx-auto">
        <Reveal>
          <div className="mb-10 sm:mb-12">
            <h2
              id="details-heading"
              className="font-serif font-semibold text-3xl sm:text-4xl text-[#0A0010] tracking-tight text-balance"
            >
              {CONTENT.details.sectionTitle}
            </h2>
          </div>
        </Reveal>

        <Reveal delay={0.05}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-y-7 sm:gap-x-8 lg:gap-0 border-y border-[#E9E6EC] py-7 lg:py-0 lg:divide-x lg:divide-[#E9E6EC]">
            {/* 01. Tanggal */}
            <div className="lg:py-8 lg:pr-6">
              <p className="text-xs font-semibold tracking-[0.14em] text-[#9B793E] mb-2">
                01. {CONTENT.details.cards.dateLabel}
              </p>
              <p className="text-lg sm:text-xl font-semibold text-[#1A0B22] leading-snug">
                {EVENT.dateLabel}
              </p>
            </div>

            {/* 02. Waktu */}
            <div className="lg:py-8 lg:px-6">
              <p className="text-xs font-semibold tracking-[0.14em] text-[#9B793E] mb-2">
                02. {CONTENT.details.cards.timeLabel}
              </p>
              <p className="text-lg sm:text-xl font-semibold text-[#1A0B22] leading-snug">
                {EVENT.timeLabel}
              </p>
            </div>

            {/* 03. Tempat */}
            <div className="lg:py-8 lg:px-6 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-[0.14em] text-[#9B793E] mb-2 inline-flex items-center gap-1.5">
                  <span>03. {CONTENT.details.cards.locationLabel}</span>
                  <ChurchIcon className="w-3.5 h-3.5 shrink-0" />
                </p>
                <p className="text-lg sm:text-xl font-semibold text-[#1A0B22] leading-snug">
                  {locationDisplay}
                </p>
                {hasAddress && (
                  <p className="mt-2 text-sm text-[#6B5B75] leading-relaxed">
                    {EVENT.address.trim()}
                  </p>
                )}
              </div>
            </div>

            {/* 04. Dress Code */}
            <div className="lg:py-8 lg:pl-6">
              <p className="text-xs font-semibold tracking-[0.14em] text-[#9B793E] mb-2">
                04. {CONTENT.details.cards.dressCodeLabel}
              </p>
              <p className="text-lg sm:text-xl font-semibold text-[#1A0B22] leading-snug">
                {dressCodeDisplay}
              </p>
              {isPanitia && (
                <p className="mt-1.5 text-sm text-[#6B5B75] leading-relaxed">
                  Khusus Panitia
                </p>
              )}
            </div>
          </div>
        </Reveal>

        {(hasMapsEmbed || hasMapsUrl || hasDirectionsUrl) && (
          <Reveal delay={0.08}>
            <div className="mt-10 rounded-xl overflow-hidden border border-[#D5CEDB] bg-white">
              {hasMapsEmbed && (
                <div className="w-full bg-[#E9E6EC]/40">
                  <iframe
                    src={EVENT.mapsEmbedUrl.trim()}
                    title={CONTENT.details.cards.mapEmbedTitle}
                    loading="lazy"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="w-full h-[320px] sm:h-[400px] lg:h-[450px] border-0 block"
                  />
                </div>
              )}

              {(hasDirectionsUrl || hasMapsUrl) && (
                <div className="px-5 py-4 sm:px-6 sm:py-5 border-t border-[#E9E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <MapPin
                      className="w-4 h-4 text-[#8A00B8] shrink-0 mt-1"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0A0010]">
                        {locationDisplay}
                      </p>
                      {hasAddress && (
                        <p className="text-xs sm:text-sm text-[#6B5B75] leading-relaxed">
                          {EVENT.address.trim()}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                    {hasDirectionsUrl && (
                      <a
                        href={EVENT.mapsDirectionsUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#8A00B8] hover:bg-[#6E0094] text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A00B8]"
                      >
                        <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{CONTENT.details.cards.directionsButton}</span>
                      </a>
                    )}

                    {hasMapsUrl && (
                      <a
                        href={EVENT.mapsUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[#8A00B8] bg-white text-sm font-semibold text-[#8A00B8] hover:bg-[#8A00B8] hover:text-white inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A00B8]"
                      >
                        <span>{CONTENT.details.cards.mapsButton}</span>
                        <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Reveal>
        )}

        <Reveal delay={0.1}>
          <p className="mt-8 max-w-2xl text-sm sm:text-base text-[#6B5B75] leading-relaxed">
            {detailsNote}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
