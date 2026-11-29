import QRCode from "qrcode";
import { EVENT } from "../config/event";
import { CONTENT } from "../config/content";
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
    return session.kursiLabels;
  }
  return [];
}

export function getTicketRegistrationCode(session: TicketSessionData): string {
  return (
    session.kodeRegistrasi ||
    buildRegistrationCode(session.uid || "", session.namaLengkap || "")
  );
}

/**
 * Menyusun isi teks lengkap di dalam QR Code agar langsung terbaca saat dipindai
 * oleh kamera HP atau pemindai panitia di meja registrasi.
 */
export function buildTicketQrPayload(session: TicketSessionData): string {
  const code = getTicketRegistrationCode(session);
  const tierLabel = session.kategoriTamu === "vip" ? "VIP (Baris 1-2)" : "REGULER (Baris 3-15)";
  const seats = getTicketSeatLabels(session);
  const companions = Array.isArray(session.namaPendamping)
    ? session.namaPendamping.filter(Boolean)
    : [];
  const participantLine =
    companions.length > 0
      ? `${session.jumlahPeserta} orang (Teman: ${companions.join(", ")})`
      : `${session.jumlahPeserta || 1} orang`;

  const lines = [
    `E-TIKET ${EVENT.title.toUpperCase()}`,
    `Gereja: ${CONTENT.churchName}`,
    `Kode: ${code}`,
    `Kategori: ${tierLabel}`,
    `Nama: ${session.namaLengkap || "-"}`,
    `Peserta: ${participantLine}`,
    ...(session.nomorHp ? [`No. HP: ${session.nomorHp}`] : []),
    `Posisi Kursi: ${seats.length > 0 ? seats.join(" | ") : "-"}`,
    `Jadwal: ${EVENT.dateLabel} · ${EVENT.timeLabel}`,
    `Lokasi: ${EVENT.locationName || CONTENT.details.cards.locationFallback}`,
    `Catatan: Tunjukkan undangan ini saat registrasi ulang.`,
  ];

  return lines.join("\n");
}

export async function generateTicketQrDataUrl(
  session: TicketSessionData,
  size = 480
): Promise<string> {
  const payload = buildTicketQrPayload(session);
  return QRCode.toDataURL(payload, {
    width: size,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0A0010",
      light: "#FFFFFF",
    },
  });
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

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Merakit kartu e-tiket lengkap berformat PNG resolusi tinggi (siap simpan ke galeri HP).
 */
export async function renderTicketCardPngDataUrl(
  session: TicketSessionData
): Promise<string> {
  const qrDataUrl = await generateTicketQrDataUrl(session, 560);
  const qrImg = await loadImage(qrDataUrl);

  const width = 1080;
  const paddingX = 80;
  const contentWidth = width - paddingX * 2;

  const tempCanvas = document.createElement("canvas");
  const tempCtx = tempCanvas.getContext("2d")!;

  const seats = getTicketSeatLabels(session);
  const companions = Array.isArray(session.namaPendamping)
    ? session.namaPendamping.filter(Boolean)
    : [];
  const code = getTicketRegistrationCode(session);
  const isVip = session.kategoriTamu === "vip";
  const tierDisplay = isVip ? "TAMU VIP · BARIS 1–2" : "TAMU REGULER · BARIS 3–15";

  const participantText =
    companions.length > 0
      ? `${session.jumlahPeserta} orang (${session.namaLengkap}, ${companions.join(", ")})`
      : `${session.jumlahPeserta || 1} orang (${session.namaLengkap})`;

  const detailEntries: Array<{ label: string; lines: string[]; highlight?: boolean }> = [
    {
      label: "NAMA PENDAFTAR",
      lines: (() => {
        tempCtx.font = "600 30px sans-serif";
        return wrapCanvasText(tempCtx, session.namaLengkap || "-", contentWidth);
      })(),
    },
    {
      label: "PESERTA HADIR",
      lines: (() => {
        tempCtx.font = "500 26px sans-serif";
        return wrapCanvasText(tempCtx, participantText, contentWidth);
      })(),
    },
    ...(session.nomorHp
      ? [
          {
            label: "NOMOR HP",
            lines: [session.nomorHp],
          },
        ]
      : []),
    {
      label: "POSISI KURSI TERDAFTAR",
      highlight: true,
      lines:
        seats.length > 0
          ? seats.map((seat, idx) => `Kursi ${idx + 1}: ${seat}`)
          : ["-"],
    },
    {
      label: "WAKTU & LOKASI ACARA",
      lines: [
        `${EVENT.dateLabel} · ${EVENT.timeLabel}`,
        EVENT.locationName || CONTENT.details.cards.locationFallback,
      ],
    },
  ];

  // Hitung tinggi kanvas secara dinamis agar tidak ada teks terpotong
  let detailsHeight = 0;
  for (const entry of detailEntries) {
    detailsHeight += 34 + entry.lines.length * 38 + 26;
  }

  const headerHeight = 290;
  const qrBlockHeight = 520;
  const noticeHeight = 185;
  const totalHeight = headerHeight + 70 + qrBlockHeight + 40 + detailsHeight + 30 + noticeHeight + 60;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext("2d")!;

  // Latar belakang putih bersih
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, totalHeight);

  // Header editorial gelap
  ctx.fillStyle = "#0A0010";
  ctx.fillRect(0, 0, width, headerHeight);

  // Garis aksen emas tipis di bawah header
  ctx.fillStyle = isVip ? "#D6B87A" : "#8A00B8";
  ctx.fillRect(0, headerHeight - 8, width, 8);

  ctx.fillStyle = "#E7CF9B";
  ctx.font = "600 24px sans-serif";
  ctx.fillText(CONTENT.churchName.toUpperCase(), paddingX, 82);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 46px Georgia, serif";
  ctx.fillText(EVENT.title, paddingX, 146);

  ctx.fillStyle = "#E9E6EC";
  ctx.font = "500 26px sans-serif";
  ctx.fillText(`${EVENT.dateLabel} · ${EVENT.timeLabel}`, paddingX, 198);

  // Baris kategori & kode registrasi di header
  ctx.fillStyle = isVip ? "#D6B87A" : "#E7CF9B";
  ctx.font = "700 24px sans-serif";
  ctx.fillText(`${tierDisplay}   ·   KODE: ${code}`, paddingX, 248);

  // Blok QR Code terpusat
  let cursorY = headerHeight + 56;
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
    "Pindai QR Code di meja registrasi untuk verifikasi kehadiran & kursi",
    width / 2,
    cursorY
  );
  ctx.textAlign = "left";

  // Garis pemisah tipis sebelum rincian
  cursorY += 34;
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
  cursorY += 6;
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
  suffix = "tiket"
): string {
  const slug = String(namaLengkap || "tamu")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return `undangan-natal-2026-${slug || "tamu"}-${suffix}.png`;
}
