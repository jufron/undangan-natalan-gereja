import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ImageIcon, Maximize2, X } from "lucide-react";
import { CONTENT } from "../config/content";
import Reveal from "./Reveal";

const GALLERY_PHOTOS = [
  {
    id: "candlelight-evening",
    src: "/assets/aistudio/1794754123259_ed81ccbc.jpg",
    alt: "Foto galeri jemaat menyalakan lilin dalam ibadah Natal",
    spanClass: "lg:col-span-7",
    heightClass: "h-[240px] sm:h-[300px] lg:h-[340px]",
    objectPosition: "object-[50%_28%]",
  },
  {
    id: "youth-candles",
    src: "/assets/aistudio/1794753332829_d315c206.jpg",
    alt: "Foto galeri kaum muda memegang lilin Natal dengan penuh sukacita",
    spanClass: "lg:col-span-5",
    heightClass: "h-[240px] sm:h-[300px] lg:h-[340px]",
    objectPosition: "object-[50%_25%]",
  },
  {
    id: "choir-stage",
    src: "/assets/aistudio/1794754107930_17e3323e.jpg",
    alt: "Foto galeri paduan suara di atas panggung ibadah",
    spanClass: "lg:col-span-4",
    heightClass: "h-[230px] sm:h-[260px] lg:h-[280px]",
    objectPosition: "object-[50%_25%]",
  },
  {
    id: "worship-band",
    src: "/assets/aistudio/IMG-20261115-WA0003_6bf8bbf8.jpg",
    alt: "Foto galeri tim musik pelayanan di atas panggung",
    spanClass: "lg:col-span-4",
    heightClass: "h-[230px] sm:h-[260px] lg:h-[280px]",
    objectPosition: "object-[50%_30%]",
  },
  {
    id: "praise-team",
    src: "/assets/aistudio/1774782436702_533bc300.jpg",
    alt: "Foto galeri tim pujian dan penyembahan di panggung",
    spanClass: "lg:col-span-4",
    heightClass: "h-[230px] sm:h-[260px] lg:h-[280px]",
    objectPosition: "object-[50%_30%]",
  },
  {
    id: "fellowship-retreat",
    src: "/assets/aistudio/854878874_28938289765787783_4395861442883495626_n_3fdfaf0e.jpg",
    alt: "Foto galeri kebersamaan jemaat dan pelayan gereja",
    spanClass: "lg:col-span-6",
    heightClass: "h-[240px] sm:h-[290px] lg:h-[320px]",
    objectPosition: "object-[50%_40%]",
  },
  {
    id: "congregation-family",
    src: "/assets/aistudio/757881056_18080002094695606_8761120469712685065_n_70714082.jpg",
    alt: "Foto galeri foto bersama keluarga besar jemaat gereja",
    spanClass: "lg:col-span-6",
    heightClass: "h-[240px] sm:h-[290px] lg:h-[320px]",
    objectPosition: "object-[50%_48%]",
  },
];

export default function PhotoGallery() {
  const [activeIndex, setActiveIndex] = useState(null);
  const [failedIds, setFailedIds] = useState(() => new Set());

  const isOpen = activeIndex !== null;
  const activePhoto = isOpen ? GALLERY_PHOTOS[activeIndex] : null;

  useEffect(() => {
    if (!isOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setActiveIndex(null);
      } else if (event.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % GALLERY_PHOTOS.length
        );
      } else if (event.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + GALLERY_PHOTOS.length) % GALLERY_PHOTOS.length
        );
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function markImageFailed(id) {
    setFailedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  return (
    <section
      id="galeri"
      aria-labelledby="gallery-heading"
      className="bg-[#0A0010] text-white px-5 sm:px-8 lg:px-12 py-16 sm:py-24"
    >
      <div className="max-w-5xl mx-auto">
        <Reveal>
          <div className="pb-6 border-b border-white/15">
            <h2
              id="gallery-heading"
              className="font-serif font-semibold text-3xl sm:text-4xl text-white tracking-tight text-balance"
            >
              {CONTENT.gallery.kicker}
            </h2>
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 sm:gap-5">
            {GALLERY_PHOTOS.map((photo, idx) => {
              const hasFailed = failedIds.has(photo.id);
              const mobileSpanClass =
                idx === GALLERY_PHOTOS.length - 1 ? "sm:col-span-2" : "";
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Lihat foto galeri ${idx + 1} dari ${GALLERY_PHOTOS.length}`}
                  className={`${mobileSpanClass} ${photo.spanClass} ${photo.heightClass} group relative w-full rounded-xl overflow-hidden border border-white/15 bg-[#1B0826] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E7CF9B] cursor-pointer`}
                >
                  {hasFailed ? (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#230633] to-[#0A0010] text-[#E7CF9B]/70">
                      <ImageIcon className="w-7 h-7" aria-hidden="true" />
                    </div>
                  ) : (
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => markImageFailed(photo.id)}
                      className={`w-full h-full object-cover ${photo.objectPosition} transition-transform duration-300 ease-out group-hover:scale-[1.03]`}
                    />
                  )}

                  <span
                    aria-hidden="true"
                    className="absolute top-3 right-3 w-9 h-9 rounded-lg bg-black/45 border border-white/20 text-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </span>
                </button>
              );
            })}
          </div>
        </Reveal>
      </div>

      {isOpen && activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau foto ${activeIndex + 1} dari ${GALLERY_PHOTOS.length}`}
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-50 bg-black/90 px-4 sm:px-8 py-6 flex flex-col items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-4 text-white">
              <p className="text-xs sm:text-sm font-medium text-[#E7CF9B] tabular-nums">
                {activeIndex + 1} / {GALLERY_PHOTOS.length}
              </p>

              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label={CONTENT.gallery.closeLabel}
                className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#12041A] flex items-center justify-center">
              {failedIds.has(activePhoto.id) ? (
                <div className="w-full h-[50vh] flex items-center justify-center text-[#E7CF9B]">
                  <ImageIcon className="w-8 h-8" aria-hidden="true" />
                </div>
              ) : (
                <img
                  src={activePhoto.src}
                  alt={activePhoto.alt}
                  referrerPolicy="no-referrer"
                  onError={() => markImageFailed(activePhoto.id)}
                  className="max-h-[75vh] w-full object-contain"
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex(
                    (activeIndex - 1 + GALLERY_PHOTOS.length) %
                      GALLERY_PHOTOS.length
                  )
                }
                aria-label={CONTENT.gallery.prevLabel}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-sm font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveIndex((activeIndex + 1) % GALLERY_PHOTOS.length)
                }
                aria-label={CONTENT.gallery.nextLabel}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-sm font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Berikutnya</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
