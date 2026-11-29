import { useState } from "react";
import fallbackLogoSvg from "../assets/logo.svg";

export const CHURCH_LOGO_SRC = "/assets/aistudio/Logo_2_5727e836.png";
export const FALLBACK_CHURCH_LOGO_SRC = fallbackLogoSvg;

/**
 * Menampilkan logo gereja secara transparan tanpa wadah atau garis tepi putih.
 */
export default function LogoMark({ size = "md", className = "" }) {
  const [logoSrc, setLogoSrc] = useState(CHURCH_LOGO_SRC);

  const dimensions =
    size === "sm"
      ? "w-12 h-12"
      : size === "lg"
      ? "w-20 h-20 sm:w-24 sm:h-24"
      : "w-16 h-16";

  return (
    <div
      className={`${dimensions} flex items-center justify-center shrink-0 ${className}`}
    >
      <img
        src={logoSrc}
        alt="Logo GKKD Bali"
        width={96}
        height={96}
        referrerPolicy="no-referrer"
        onError={() => {
          if (logoSrc !== fallbackLogoSvg) {
            setLogoSrc(fallbackLogoSvg);
          }
        }}
        className="w-full h-full object-contain"
      />
    </div>
  );
}
