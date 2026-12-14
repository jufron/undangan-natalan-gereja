import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { CONTENT } from "../config/content";

/**
 * Tombol mengambang bulat "Kembali ke atas" bergaya kaca iOS di kanan bawah,
 * sejajar dengan pemutar musik di kiri bawah dan memenuhi target sentuh 44px+.
 */
export default function BackToTopButton() {
  const [visible, setVisible] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    function handleScroll() {
      setVisible(window.scrollY > 220);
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

  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 sm:bottom-5 sm:right-5 z-40">
      <button
        type="button"
        onClick={scrollToTop}
        aria-label={CONTENT.footer.backToTop}
        title={CONTENT.footer.backToTop}
        className="w-12 h-12 min-h-[48px] min-w-[48px] rounded-full bg-white/72 hover:bg-white/88 active:scale-95 backdrop-blur-2xl backdrop-saturate-150 text-[#1A0B22] border border-white/75 ring-1 ring-[#1A0B22]/8 shadow-[0_12px_32px_rgba(10,0,16,0.18),0_2px_6px_rgba(10,0,16,0.08),inset_0_1px_1px_rgba(255,255,255,0.9)] flex items-center justify-center transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A00B8] cursor-pointer"
      >
        <ArrowUp className="w-5 h-5 text-[#1A0B22] shrink-0" aria-hidden="true" />
      </button>
    </div>
  );
}
