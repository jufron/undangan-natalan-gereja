import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { CONTENT } from "../config/content";
import { ENABLE_MUSIC } from "../config/event";

/**
 * Tombol mengambang "Kembali ke atas" yang muncul saat halaman digulir,
 * diposisikan aman di atas pemutar musik (jika aktif) dan memenuhi target sentuh 44px+.
 */
export default function BackToTopButton() {
  const [visible, setVisible] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    function handleScroll() {
      setVisible(window.scrollY > 320);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (!visible) {
    return null;
  }

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: shouldReduceMotion ? "auto" : "smooth",
    });
  }

  const bottomOffsetClass = ENABLE_MUSIC
    ? "bottom-[max(5rem,calc(env(safe-area-inset-bottom)+4.5rem))]"
    : "bottom-[max(1.25rem,env(safe-area-inset-bottom))]";

  return (
    <div className={`fixed right-5 z-40 ${bottomOffsetClass}`}>
      <button
        type="button"
        onClick={scrollToTop}
        aria-label={CONTENT.footer.backToTop}
        title={CONTENT.footer.backToTop}
        className="min-h-[44px] min-w-[44px] px-3.5 py-2.5 rounded-lg bg-[#0A0010] text-white border border-[#D6B87A]/50 shadow-lg hover:bg-[#3B0052] hover:border-[#D6B87A] inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A00B8] cursor-pointer"
      >
        <ArrowUp className="w-4 h-4 text-[#E7CF9B] shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Ke Atas</span>
      </button>
    </div>
  );
}
