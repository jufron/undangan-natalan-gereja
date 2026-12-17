import QRCode from "qrcode";
import { CONTENT } from "../config/content";
import { EVENT, getDressCodeForTier } from "../config/event";
import {
  CHURCH_LOGO_SRC,
  FALLBACK_CHURCH_LOGO_SRC,
} from "../components/LogoMark";
import {
  buildRegistrationCode,
  formatSeatLabel,
  getShortUidCode,
  normalizeGuestTier,
} from "./seats";

export interface TicketTheme {
  primary: string;
  surface: string;
  border: string;
  divider: string;
  accent: string;
  accentSoft: string;
  noticeBg: string;
}

export function getTicketTheme(tier?: string): TicketTheme {
  const normalized = normalizeGuestTier(tier);
  if (normalized === "vip") {
    return {
      primary: "#8B0D14",
      surface: "#FDF7F7",
      border: "#D9B3B5",
      divider: "#EAD2D4",
      accent: "#D6B87A",
      accentSoft: "#F3E1B8",
      noticeBg: "#F7E9EA",
    };
  }
  if (normalized === "panitia") {
    return {
      primary: "#0C2142",
      surface: "#F5F8FC",
      border: "#B7C6DA",
      divider: "#D5DFEC",
      accent: "#D6B87A",
      accentSoft: "#F3E1B8",
      noticeBg: "#E8EFF7",
    };
  }
  return {
    primary: "#0B3B24",
    surface: "#F5FAF7",
    border: "#B5D1C3",
    divider: "#D3E4DC",
    accent: "#D6B87A",
    accentSoft: "#F3E1B8",
    noticeBg: "#E7F2EC",
  };
}

export interface TicketSessionData {
  uid?: string;
  googleEmail?: string;
  kodeRegistrasi?: string;
  namaLengkap: string;
  nomorHp?: string;
  alamat?: string;
  sumberUndangan?: string;
  jumlahPeserta: number;
  namaPendamping?: string[];
  kategoriTamu: "vip" | "panitia" | "reguler";
  kursiIds?: string[];
  kursiLabels?: string[];
  submittedAt?: string;
}

export function getTicketSeatLabels(session: TicketSessionData): string[] {
  if (Array.isArray(session.kursiIds) && session.kursiIds.length > 0) {
    return session.kursiIds.map((id) => formatSeatLabel(id));
  }
  if (Array.isArray(session.kursiLabels) && session.kursiLabels.length > 0) {
    return session.kursiLabels.map((label) =>
      String(label)
        .replace(/\s*\((VIP|Reguler)\)$/i, "")
        .replace(/\bDeret\s+([1-4])\b/gi, "Blok $1")
        .replace(/\s*\((Kiri|Kiri Tengah|Kanan Tengah|Kanan Pojok)\)/gi, "")
        .replace(/·\s*No\.\s+(\d+)/i, "· Kursi $1")
        .trim()
    );
  }
  return [];
}

export function getTicketRegistrationCode(session: TicketSessionData): string {
  return (
    session.kodeRegistrasi ||
    buildRegistrationCode(session.uid || "", session.namaLengkap || "")
  );
}

export function getTicketShortUid(session: TicketSessionData): string {
  if (session.uid) {
    return getShortUidCode(session.uid, session.namaLengkap || "");
  }
  if (session.kodeRegistrasi) {
    const tail = String(session.kodeRegistrasi).split("-").pop() || "";
    const cleaned = tail.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    if (cleaned.length >= 6) {
      return cleaned.slice(0, 6);
    }
  }
  return getShortUidCode("", session.namaLengkap || "");
}

export function formatCompanionsSummary(session: TicketSessionData): string {
  const companions = Array.isArray(session.namaPendamping)
    ? session.namaPendamping.filter(Boolean)
    : [];
  if (companions.length === 0) {
    return "Tidak ada (hadir sendiri)";
  }
  return `${companions.length} orang (${companions.join(", ")})`;
}

/**
 * Menyusun isi QR Code hanya berupa UID 6 karakter agar struktur QR sangat sederhana
 * dan seketika terbaca oleh sistem maupun kamera registrasi.
 */
export function buildTicketQrPayload(session: TicketSessionData): string {
  return getTicketShortUid(session);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function loadChurchLogoImage(): Promise<HTMLImageElement | null> {
  try {
    return await loadImage(CHURCH_LOGO_SRC);
  } catch {
    try {
      return await loadImage(FALLBACK_CHURCH_LOGO_SRC);
    } catch {
      return null;
    }
  }
}

/**
 * Menghasilkan QR Code dengan Error Correction Level H dan logo gereja di posisi tengah,
 * tetap optimal dan cepat terbaca oleh Google Camera.
 */
export async function generateTicketQrDataUrl(
  session: TicketSessionData,
  size = 520
): Promise<string> {
  const payload = buildTicketQrPayload(session);
  const canvas = document.createElement("canvas");

  await QRCode.toCanvas(canvas, payload, {
    width: size,
    margin: 2,
    errorCorrectionLevel: "H",
    color: {
      dark: "#0A0010",
      light: "#FFFFFF",
    },
  });

  const ctx = canvas.getContext("2d");
  const logoImg = await loadChurchLogoImage();

  if (ctx && logoImg) {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const targetLogoBox = Math.round(canvas.width * 0.185);
    const scale = Math.min(
      targetLogoBox / (logoImg.width || targetLogoBox),
      targetLogoBox / (logoImg.height || targetLogoBox)
    );
    const drawW = Math.max(1, Math.round((logoImg.width || targetLogoBox) * scale));
    const drawH = Math.max(1, Math.round((logoImg.height || targetLogoBox) * scale));
    const drawX = Math.round(centerX - drawW / 2);
    const drawY = Math.round(centerY - drawH / 2);

    // Buat siluet putih tipis mengikuti bentuk asli logo (tanpa kotak/border tempelan)
    const haloCanvas = document.createElement("canvas");
    haloCanvas.width = drawW;
    haloCanvas.height = drawH;
    const haloCtx = haloCanvas.getContext("2d");
    if (haloCtx) {
      haloCtx.drawImage(logoImg, 0, 0, drawW, drawH);
      haloCtx.globalCompositeOperation = "source-in";
      haloCtx.fillStyle = "#FFFFFF";
      haloCtx.fillRect(0, 0, drawW, drawH);

      const haloRadius = Math.max(3, Math.round(canvas.width * 0.008));
      const steps = 12;
      ctx.save();
      for (let i = 0; i < steps; i += 1) {
        const angle = (i / steps) * Math.PI * 2;
        ctx.drawImage(
          haloCanvas,
          drawX + Math.cos(angle) * haloRadius,
          drawY + Math.sin(angle) * haloRadius
        );
      }
      ctx.drawImage(haloCanvas, drawX, drawY);
      ctx.restore();
    }

    ctx.drawImage(logoImg, drawX, drawY, drawW, drawH);
  }

  return canvas.toDataURL("image/png");
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["-"];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const testLine = `${current} ${words[i]}`;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function formatSubmittedAtWita(isoString?: string): string {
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
 * Merakit Undangan Digital lengkap berformat PNG resolusi tinggi untuk disimpan ke handphone.
 */
export async function renderTicketCardPngDataUrl(
  session: TicketSessionData
): Promise<string> {
  const qrDataUrl = await generateTicketQrDataUrl(session, 580);
  const qrImg = await loadImage(qrDataUrl);

  const width = 1080;
  const paddingX = 80;
  const contentWidth = width - paddingX * 2;

  const tempCanvas = document.createElement("canvas");
  const tempCtx = tempCanvas.getContext("2d")!;

  const seats = getTicketSeatLabels(session);
  const code = getTicketRegistrationCode(session);
  const shortUid = getTicketShortUid(session);
  const isVip = session.kategoriTamu === "vip";
  const isPanitia = session.kategoriTamu === "panitia";
  const isNoSeatTier = isVip || isPanitia;
  const tierDisplay = isVip ? "VIP" : isPanitia ? "Panitia & Pengisi" : "Reguler";
  const theme = getTicketTheme(session.kategoriTamu);
  const dressCodeDisplay = getDressCodeForTier(session.kategoriTamu);
  const guestCount = Number(session.jumlahPeserta) || 1;
  const companionsText = formatCompanionsSummary(session);
  const locationText =
    [EVENT.locationName, EVENT.address].filter(Boolean).join(" — ") ||
    CONTENT.details.cards.locationFallback;
  const submittedText = formatSubmittedAtWita(session.submittedAt);

  tempCtx.font = "600 28px sans-serif";
  const detailEntries: Array<{ label: string; lines: string[]; highlight?: boolean }> = [
    {
      label: "ACARA",
      lines: wrapCanvasText(tempCtx, EVENT.title, contentWidth),
    },
    {
      label: "TANGGAL & WAKTU",
      lines: wrapCanvasText(
        tempCtx,
        `${EVENT.dateLabel} · ${EVENT.timeLabel}`,
        contentWidth
      ),
    },
    {
      label: "LOKASI",
      lines: wrapCanvasText(tempCtx, locationText, contentWidth),
    },
    {
      label: "DRESS CODE",
      lines: wrapCanvasText(tempCtx, dressCodeDisplay, contentWidth),
    },
    {
      label: "NAMA LENGKAP",
      lines: wrapCanvasText(tempCtx, session.namaLengkap || "-", contentWidth),
    },
    ...(session.googleEmail
      ? [
          {
            label: "AKUN GOOGLE",
            lines: wrapCanvasText(tempCtx, session.googleEmail, contentWidth),
          },
        ]
      : []),
    {
      label: "NOMOR HP",
      lines: [session.nomorHp || "-"],
    },
    {
      label: "ALAMAT",
      lines: wrapCanvasText(tempCtx, session.alamat || "-", contentWidth),
    },
    {
      label: "JUMLAH PESERTA",
      lines: [`${guestCount} orang`],
    },
    {
      label: "ORANG DIBAWA",
      lines: wrapCanvasText(tempCtx, companionsText, contentWidth),
    },
    ...(session.sumberUndangan
      ? [
          {
            label: "SUMBER UNDANGAN",
            lines: [session.sumberUndangan],
          },
        ]
      : []),
    ...(submittedText
      ? [
          {
            label: "WAKTU KONFIRMASI",
            lines: [submittedText],
          },
        ]
      : []),
    {
      label: "TIPE TEMPAT DUDUK",
      highlight: true,
      lines: [tierDisplay],
    },
    ...(!isNoSeatTier || seats.length > 0
      ? [
          {
            label: "NOMOR KURSI",
            highlight: true,
            lines:
              seats.length > 0
                ? seats.length === 1
                  ? [seats[0]]
                  : seats.map((seat, idx) => `${idx + 1}. ${seat}`)
                : ["-"],
          },
        ]
      : []),
  ];

  // Hitung tinggi kanvas secara dinamis agar tidak ada teks terpotong
  let detailsHeight = 0;
  for (const entry of detailEntries) {
    detailsHeight += 34 + entry.lines.length * 38 + 20;
  }

  const headerHeight = 250;
  const footerStripHeight = 20;
  const qrSectionHeight = 52 + 448 + 38 + 44 + 42 + 30 + 42;
  const noticeHeight = 180;
  const totalHeight =
    headerHeight +
    qrSectionHeight +
    detailsHeight +
    16 +
    noticeHeight +
    56 +
    footerStripHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext("2d")!;

  // Latar belakang lembut selaras warna tipe e-ticket
  ctx.fillStyle = theme.surface;
  ctx.fillRect(0, 0, width, totalHeight);

  // Header editorial berwarna berdasarkan tipe undangan dengan logo gereja di pojok kanan atas
  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, 0, width, headerHeight);

  // Garis aksen emas tipis di bawah header
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, headerHeight - 8, width, 8);

  const headerLogoImg = await loadChurchLogoImage();
  if (headerLogoImg) {
    const logoBoxSize = 118;
    const logoBoxX = width - paddingX - logoBoxSize;
    const logoBoxY = 63;

    const scale = Math.min(
      logoBoxSize / (headerLogoImg.width || logoBoxSize),
      logoBoxSize / (headerLogoImg.height || logoBoxSize)
    );
    const drawW = (headerLogoImg.width || logoBoxSize) * scale;
    const drawH = (headerLogoImg.height || logoBoxSize) * scale;
    const drawX = logoBoxX + (logoBoxSize - drawW) / 2;
    const drawY = logoBoxY + (logoBoxSize - drawH) / 2;

    ctx.drawImage(headerLogoImg, drawX, drawY, drawW, drawH);
  }

  ctx.fillStyle = theme.accentSoft;
  ctx.font = "600 24px sans-serif";
  ctx.fillText(CONTENT.churchName.toUpperCase(), paddingX, 80);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 50px Georgia, serif";
  ctx.fillText(CONTENT.rsvpSummary.ticketHeading, paddingX, 146);

  // Tipe & kode registrasi tanpa pengulangan jadwal/lokasi
  ctx.fillStyle = theme.accentSoft;
  ctx.font = "700 24px sans-serif";
  ctx.fillText(`TIPE: ${tierDisplay.toUpperCase()}   ·   KODE: ${code}`, paddingX, 202);

  // Blok QR Code berlogo tengah di atas bidang putih kontras tinggi
  let cursorY = headerHeight + 52;
  const qrBoxSize = 400;
  const qrBoxX = (width - qrBoxSize) / 2;

  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, qrBoxX - 24, cursorY, qrBoxSize + 48, qrBoxSize + 48, 20);
  ctx.fill();

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, qrBoxX - 24, cursorY, qrBoxSize + 48, qrBoxSize + 48, 20);
  ctx.stroke();

  ctx.drawImage(qrImg, qrBoxX, cursorY + 24, qrBoxSize, qrBoxSize);

  // Tampilkan kode UID 6 digit tepat di bawah QR Code untuk input manual saat kendala kamera
  cursorY += qrBoxSize + 48 + 38;
  ctx.textAlign = "center";
  ctx.fillStyle = "#6B5B75";
  ctx.font = "600 18px sans-serif";
  ctx.fillText("KODE MANUAL (UID)", width / 2, cursorY);

  cursorY += 44;
  ctx.fillStyle = theme.primary;
  ctx.font = "700 38px monospace";
  ctx.fillText(shortUid.split("").join(" "), width / 2, cursorY);

  cursorY += 42;
  ctx.fillStyle = "#6B5B75";
  ctx.font = "500 22px sans-serif";
  ctx.fillText(
    "Pindai QR Code atau input kode di atas di meja registrasi",
    width / 2,
    cursorY
  );
  ctx.textAlign = "left";

  // Garis pemisah tipis sebelum rincian
  cursorY += 30;
  ctx.fillStyle = theme.divider;
  ctx.fillRect(paddingX, cursorY, contentWidth, 2);
  cursorY += 42;

  // Rincian tamu & posisi kursi
  for (const entry of detailEntries) {
    ctx.fillStyle = "#6B5B75";
    ctx.font = "600 20px sans-serif";
    ctx.fillText(entry.label, paddingX, cursorY);
    cursorY += 34;

    ctx.fillStyle = entry.highlight ? theme.primary : "#1A0B22";
    ctx.font = entry.highlight ? "700 28px sans-serif" : "600 28px sans-serif";
    for (const line of entry.lines) {
      ctx.fillText(line, paddingX, cursorY);
      cursorY += 38;
    }

    cursorY += 20;
  }

  // Kotak pengingat wajib membawa undangan saat registrasi
  cursorY += 4;
  ctx.fillStyle = theme.noticeBg;
  drawRoundedRect(ctx, paddingX, cursorY, contentWidth, noticeHeight, 16);
  ctx.fill();

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, paddingX, cursorY, contentWidth, noticeHeight, 16);
  ctx.stroke();

  ctx.fillStyle = theme.primary;
  ctx.font = "700 24px sans-serif";
  ctx.fillText(
    CONTENT.rsvpSummary.registrationNoticeTitle.toUpperCase(),
    paddingX + 32,
    cursorY + 50
  );

  ctx.fillStyle = "#1A0B22";
  ctx.font = "500 23px sans-serif";
  const noticeLines = wrapCanvasText(
    ctx,
    CONTENT.rsvpSummary.registrationNoticeBody,
    contentWidth - 64
  );
  let noticeY = cursorY + 92;
  for (const line of noticeLines.slice(0, 3)) {
    ctx.fillText(line, paddingX + 32, noticeY);
    noticeY += 33;
  }

  // Garis penutup bawah berwarna sesuai tipe undangan
  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, totalHeight - footerStripHeight, width, footerStripHeight);

  return canvas.toDataURL("image/png");
}

export function triggerPngDownload(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildSafeTicketFilename(
  namaLengkap: string,
  suffix = "undangan-digital"
): string {
  const slug = String(namaLengkap || "tamu")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return `undangan-natal-2026-${slug || "tamu"}-${suffix}.png`;
}
