import { CONTENT } from "../config/content";
import {
  canonicalizeSeatId,
  isNoSeatTier,
  isSeatAllowedForTier,
  normalizeGuestTier,
} from "./seats";

export const ALLOWED_SOURCES = CONTENT.rsvp.fields.sourceOptions;
export const PERSON_NAME_REGEX = /^[A-Za-z'., -]+$/;
export const CANONICAL_PHONE_REGEX = /^\+628[1-9][0-9]{6,12}$/;

/**
 * Menormalkan spasi berlebih menjadi spasi tunggal.
 */
export function collapseWhitespace(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

/**
 * Normalisasi kanonik nama orang (huruf kecil, tanpa tanda baca/spasi ganda)
 * untuk deteksi duplikasi lintas variasi penulisan.
 */
export function canonicalizePersonName(rawName) {
  return String(rawName || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalisasi kanonik alamat (huruf kecil & angka, tanpa tanda baca/spasi ganda)
 * untuk deteksi duplikasi alamat lintas variasi penulisan.
 */
export function canonicalizeAddress(rawAddress) {
  return String(rawAddress || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Memvalidasi format nama lengkap pendaftar atau nama teman.
 */
export function validatePersonName(rawName, { isCompanion = false, index = 1 } = {}) {
  const v = CONTENT.rsvp.validation;
  const name = collapseWhitespace(rawName);
  const idx = String(index);

  if (!name) {
    return isCompanion
      ? v.companionRequired.replace("{index}", idx)
      : v.fullNameRequired;
  }

  if (name.length < 3 || name.length > 120) {
    return isCompanion
      ? v.companionMin.replace("{index}", idx)
      : v.fullNameMin;
  }

  if (!PERSON_NAME_REGEX.test(name)) {
    return isCompanion
      ? v.companionChars.replace("{index}", idx)
      : v.fullNameChars;
  }

  const lettersOnly = name.replace(/[^A-Za-z]/g, "");
  if (lettersOnly.length < 2 || /^([a-z])\1+$/i.test(lettersOnly)) {
    return isCompanion
      ? v.companionInvalid.replace("{index}", idx)
      : v.fullNameInvalid;
  }

  return "";
}

/**
 * Memvalidasi format nomor HP Indonesia (08..., 62..., atau +62...)
 * dengan standar +628[1-9]..., panjang 9-15 digit, serta menolak nomor dummy berulang.
 */
export function validateIndonesianPhone(rawPhone) {
  const v = CONTENT.rsvp.validation;
  const value = String(rawPhone || "").trim();
  if (!value) {
    return v.phoneRequired;
  }

  if (!/^\+?[0-9]+$/.test(value)) {
    return v.phoneChars;
  }

  const digitsOnly = value.replace(/^\+/, "");
  if (digitsOnly.length < 9 || digitsOnly.length > 15) {
    return v.phoneFormat;
  }

  if (!/^(08|62|\+62)/.test(value)) {
    return v.phoneFormat;
  }

  let canonical = value;
  if (value.startsWith("62")) {
    canonical = `+${value}`;
  } else if (value.startsWith("08")) {
    canonical = `+62${value.slice(1)}`;
  }

  if (!CANONICAL_PHONE_REGEX.test(canonical)) {
    return v.phoneFormat;
  }

  const subscriberDigits = canonical.slice(3);
  if (/^(.)\1+$/.test(subscriberDigits) || /(.)\1{6,}/.test(subscriberDigits)) {
    return v.phoneInvalid;
  }

  return "";
}

/**
 * Memvalidasi format dan kelengkapan alamat tempat tinggal (minimal 10 karakter).
 */
export function validateAddress(rawAddress) {
  const v = CONTENT.rsvp.validation;
  const address = collapseWhitespace(rawAddress);

  if (!address) {
    return v.addressRequired;
  }

  if (address.length < 10 || address.length > 500) {
    return v.addressMin;
  }

  const lettersOnly = address.replace(/[^A-Za-z]/g, "");
  const compactNoSpaces = address.replace(/\s+/g, "");
  if (lettersOnly.length < 3 || /^(.)\1+$/i.test(compactNoSpaces)) {
    return v.addressInvalid;
  }

  return "";
}

/**
 * Memvalidasi seluruh field form RSVP termasuk keunikan antar nama serta kecocokan kursi.
 */
export function validateRsvpForm(values, maxGuests = 3) {
  const errors = {};
  const v = CONTENT.rsvp.validation;

  const fullNameError = validatePersonName(values.namaLengkap, {
    isCompanion: false,
  });
  if (fullNameError) {
    errors.namaLengkap = fullNameError;
  }

  const phoneError = validateIndonesianPhone(values.nomorHp);
  if (phoneError) {
    errors.nomorHp = phoneError;
  }

  const addressError = validateAddress(values.alamat);
  if (addressError) {
    errors.alamat = addressError;
  }

  if (!ALLOWED_SOURCES.includes(values.sumberUndangan)) {
    errors.sumberUndangan = v.sourceRequired;
  }

  const tier = normalizeGuestTier(values.kategoriTamu);
  const noSeatTier = isNoSeatTier(tier);
  const effectiveMax = noSeatTier ? Math.max(4, Number(maxGuests) || 100) : maxGuests;

  const count = Number(values.jumlahPeserta);
  if (!Number.isInteger(count) || count < 1 || count > effectiveMax) {
    const rangeMsg =
      tier === "panitia"
        ? v.guestCountRangePanitia
        : tier === "vip"
        ? v.guestCountRangeVip
        : v.guestCountRange;
    errors.jumlahPeserta = rangeMsg.replace("{max}", String(effectiveMax));
  }

  const mainCanonicalName = canonicalizePersonName(values.namaLengkap);

  if (Number.isInteger(count) && count > 1 && count <= effectiveMax) {
    const companionErrors = [];
    const seenCompanions = new Set();
    const expectedCount = count - 1;

    for (let i = 0; i < expectedCount; i += 1) {
      const rawComp = (values.namaPendamping || [])[i] || "";
      let compError = validatePersonName(rawComp, {
        isCompanion: true,
        index: i + 1,
      });

      if (!compError) {
        const compCanonical = canonicalizePersonName(rawComp);
        if (mainCanonicalName && compCanonical === mainCanonicalName) {
          compError = v.companionSameAsSelf.replace("{index}", String(i + 1));
        } else if (seenCompanions.has(compCanonical)) {
          compError = v.companionDuplicate.replace("{index}", String(i + 1));
        } else {
          seenCompanions.add(compCanonical);
        }
      }

      companionErrors[i] = compError;
    }

    if (companionErrors.some(Boolean)) {
      errors.namaPendamping = companionErrors;
    }
  }

  if (!noSeatTier) {
    const rawSeats = Array.isArray(values.kursiIds) ? values.kursiIds : [];
    const selectedSeats = rawSeats.map((seatId) => {
      const raw = String(seatId || "").trim().toUpperCase();
      return canonicalizeSeatId(raw) || raw;
    });
    if (Number.isInteger(count) && selectedSeats.length !== count) {
      errors.kursiIds = v.seatsCountMismatch.replace("{count}", String(count));
    } else if (new Set(selectedSeats).size !== selectedSeats.length) {
      errors.kursiIds = v.seatsDuplicate;
    } else if (selectedSeats.some((seatId) => !isSeatAllowedForTier(seatId, tier))) {
      errors.kursiIds = v.seatsInvalidTier;
    }
  }

  return errors;
}
