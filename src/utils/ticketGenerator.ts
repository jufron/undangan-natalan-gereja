import QRCode from "qrcode";
import { CONTENT } from "../config/content";
import {
  CHURCH_LOGO_SRC,
  FALLBACK_CHURCH_LOGO_SRC,
} from "../components/LogoMark";
import { buildRegistrationCode, formatSeatLabel } from "./seats";

export interface TicketSessionData {
  uid?: string;
  googleEmail?: string;
  kodeRegistrasi?: string;
  namaLengkap: string;
  nomorHp?: string;
  alamat?: string;
  jumlahPeserta: number;
  namaPendamping?: string[];
  kategoriTamu: "vip" | "reguler";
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
        .replace(/·\s*Kursi\s+(\d+)/i, "· No. $1")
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
 * Menyusun isi QR Code yang ringkas dan terstruktur agar cepat dipindai Google Camera:
 * Nama, Alamat, Nomor HP, Orang dibawa, Tipe tempat duduk, dan Nomor kursi.
 */
export function buildTicketQrPayload(session: TicketSessionData): string {
  const tierLabel = session.kategoriTamu === "vip" ? "VIP" : "Reguler";
  const seats = getTicketSeatLabels(session);
  const companionsText = formatCompanionsSummary(session);

  return [
    `Nama: ${session.namaLengkap || "-"}`,
    `Alamat: ${session.alamat || "-"}`,
    `No. HP: ${session.nomorHp || "-"}`,
    `Orang dibawa: ${companionsText}`,
    `Tipe: ${tierLabel}`,
    `Kursi: ${seats.length > 0 ? seats.join(" | ") : "-"}`,
  ].join("\n");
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
    const badgeSize = Math.round(canvas.width * 0.24);
    const badgeX = Math.round(centerX - badgeSize / 2);
    const badgeY = Math.round(centerY - badgeSize / 2);
    const badgeRadius = Math.round(badgeSize * 0.18);

    // Latar putih kotak membulat bersih di tengah QR agar modul QR sekitar tidak terganggu
    // dan tulisan "gkkd bali" pada logo tetap utuh tanpa terpotong lingkaran
    ctx.save();
    drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, badgeRadius);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = Math.max(2, Math.round(canvas.width * 0.005));
    ctx.strokeStyle = "#E9E6EC";
    ctx.stroke();
    ctx.restore();

    const pad = Math.round(badgeSize * 0.08);
    const maxDrawSize = badgeSize - pad * 2;
    const scale = Math.min(
      maxDrawSize / (logoImg.width || maxDrawSize),
      maxDrawSize / (logoImg.height || maxDrawSize)
    );
    const drawW = (logoImg.width || maxDrawSize) * scale;
    const drawH = (logoImg.height || maxDrawSize) * scale;
    const drawX = centerX - drawW / 2;
    const drawY = centerY - drawH / 2;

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
  const isVip = session.kategoriTamu === "vip";
  const tierDisplay = isVip ? "VIP" : "Reguler";
  const companionsText = formatCompanionsSummary(session);

  tempCtx.font = "600 28px sans-serif";
  const detailEntries: Array<{ label: string; lines: string[]; highlight?: boolean }> = [
    {
      label: "NAMA",
      lines: wrapCanvasText(tempCtx, session.namaLengkap || "-", contentWidth),
    },
    {
      label: "ALAMAT",
      lines: wrapCanvasText(tempCtx, session.alamat || "-", contentWidth),
    },
    {
      label: "NOMOR HP",
      lines: [session.nomorHp || "-"],
    },
    {
      label: "ORANG DIBAWA",
      lines: wrapCanvasText(tempCtx, companionsText, contentWidth),
    },
    {
      label: "TIPE TEMPAT DUDUK",
      highlight: true,
      lines: [tierDisplay],
    },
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
  ];

  // Hitung tinggi kanvas secara dinamis agar tidak ada teks terpotong
  let detailsHeight = 0;
  for (const entry of detailEntries) {
    detailsHeight += 34 + entry.lines.length * 38 + 24;
  }

  const headerHeight = 250;
  const qrBlockHeight = 520;
  const noticeHeight = 180;
  const totalHeight =
    headerHeight + 60 + qrBlockHeight + 36 + detailsHeight + 28 + noticeHeight + 60;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext("2d")!;

  // Latar belakang putih bersih
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, totalHeight);

  // Header editorial gelap dengan logo gereja di pojok kanan atas
  ctx.fillStyle = "#0A0010";
  ctx.fillRect(0, 0, width, headerHeight);

  // Garis aksen emas/ungu tipis di bawah header
  ctx.fillStyle = isVip ? "#D6B87A" : "#8A00B8";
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

  ctx.fillStyle = "#E7CF9B";
  ctx.font = "600 24px sans-serif";
  ctx.fillText(CONTENT.churchName.toUpperCase(), paddingX, 80);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 50px Georgia, serif";
  ctx.fillText(CONTENT.rsvpSummary.ticketHeading, paddingX, 146);

  // Tipe & kode registrasi tanpa pengulangan jadwal/lokasi
  ctx.fillStyle = isVip ? "#D6B87A" : "#E7CF9B";
  ctx.font = "700 24px sans-serif";
  ctx.fillText(`TIPE: ${tierDisplay.toUpperCase()}   ·   KODE: ${code}`, paddingX, 202);

  // Blok QR Code berlogo tengah
  let cursorY = headerHeight + 52;
  const qrBoxSize = 400;
  const qrBoxX = (width - qrBoxSize) / 2;

  ctx.strokeStyle = "#E9E6EC";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, qrBoxX - 24, cursorY, qrBoxSize + 48, qrBoxSize + 48, 20);
  ctx.stroke();

  ctx.drawImage(qrImg, qrBoxX, cursorY + 24, qrBoxSize, qrBoxSize);

  cursorY += qrBoxSize + 84;
  ctx.fillStyle = "#6B5B75";
  ctx.font = "500 22px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "Pindai QR Code di meja registrasi untuk verifikasi data & kursi",
    width / 2,
    cursorY
  );
  ctx.textAlign = "left";

  // Garis pemisah tipis sebelum rincian
  cursorY += 32;
  ctx.fillStyle = "#E9E6EC";
  ctx.fillRect(paddingX, cursorY, contentWidth, 2);
  cursorY += 42;

  // Rincian tamu & posisi kursi
  for (const entry of detailEntries) {
    ctx.fillStyle = "#6B5B75";
    ctx.font = "600 20px sans-serif";
    ctx.fillText(entry.label, paddingX, cursorY);
    cursorY += 34;

    ctx.fillStyle = entry.highlight ? (isVip ? "#9B793E" : "#8A00B8") : "#1A0B22";
    ctx.font = entry.highlight ? "700 28px sans-serif" : "600 28px sans-serif";
    for (const line of entry.lines) {
      ctx.fillText(line, paddingX, cursorY);
      cursorY += 38;
    }

    cursorY += 24;
  }

  // Kotak pengingat wajib membawa undangan saat registrasi
  cursorY += 4;
  ctx.fillStyle = "#FBF8FD";
  drawRoundedRect(ctx, paddingX, cursorY, contentWidth, noticeHeight, 16);
  ctx.fill();

  ctx.strokeStyle = "#D5CEDB";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, paddingX, cursorY, contentWidth, noticeHeight, 16);
  ctx.stroke();

  ctx.fillStyle = "#3B0052";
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
