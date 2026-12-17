import type React from "react";

export type WhatsAppPhoneResult =
  | { ok: true; normalizedPhone: string; url: string }
  | { ok: false; reason: string };

/**
 * Normalizes a customer phone number into digits-only international format
 * suitable for https://wa.me/{digits} without guessing or double-prefixing 91.
 */
export function normalizeWhatsAppPhone(
  phone?: string | null,
  normalizedPhone?: string | null
): WhatsAppPhoneResult {
  const raw = (phone ?? "").trim() || (normalizedPhone ?? "").trim();
  if (!raw) {
    return { ok: false, reason: "Customer phone number is missing." };
  }

  if (/[a-zA-Z]/.test(raw)) {
    return {
      ok: false,
      reason: "Invalid phone number for WhatsApp. Remove letters or non-phone text.",
    };
  }

  const hasPlusPrefix = raw.startsWith("+");
  const digits = raw.replace(/\D/g, "");

  if (!digits || /^0+$/.test(digits)) {
    return {
      ok: false,
      reason: "Invalid phone number for WhatsApp. Check country code and digits.",
    };
  }

  const hasDoubleZero = !hasPlusPrefix && digits.startsWith("00");

  if (hasPlusPrefix || hasDoubleZero) {
    let intl = hasDoubleZero ? digits.slice(2) : digits;
    if (intl.startsWith("910") && intl.length === 13) {
      intl = `91${intl.slice(3)}`;
    }
    if (intl.startsWith("0") || intl.length < 8 || intl.length > 15) {
      return {
        ok: false,
        reason: "Invalid international phone number for WhatsApp.",
      };
    }
    if (intl.startsWith("91") && !/^91[1-9]\d{9}$/.test(intl)) {
      return {
        ok: false,
        reason: "Invalid Indian phone number with +91 country code.",
      };
    }
    return {
      ok: true,
      normalizedPhone: intl,
      url: `https://wa.me/${intl}`,
    };
  }

  // Already includes Indian country code 91 + 10 digits (never append 91 twice)
  if (digits.startsWith("91")) {
    if (/^91[1-9]\d{9}$/.test(digits)) {
      return {
        ok: true,
        normalizedPhone: digits,
        url: `https://wa.me/${digits}`,
      };
    }
    return {
      ok: false,
      reason: "Invalid Indian phone number starting with 91.",
    };
  }

  // National Indian trunk prefix 0XXXXXXXXXX -> 91XXXXXXXXXX
  if (digits.length === 11 && digits.startsWith("0")) {
    const subscriber = digits.slice(1);
    if (/^[1-9]\d{9}$/.test(subscriber)) {
      const e164 = `91${subscriber}`;
      return {
        ok: true,
        normalizedPhone: e164,
        url: `https://wa.me/${e164}`,
      };
    }
    return {
      ok: false,
      reason: "Invalid phone number for WhatsApp.",
    };
  }

  // Standard 10-digit Indian mobile number -> 91XXXXXXXXXX
  if (digits.length === 10) {
    if (/^[6-9]\d{9}$/.test(digits)) {
      const e164 = `91${digits}`;
      return {
        ok: true,
        normalizedPhone: e164,
        url: `https://wa.me/${e164}`,
      };
    }
    return {
      ok: false,
      reason: "Invalid 10-digit number. Add country code (e.g. +1) for non-Indian numbers.",
    };
  }

  // Stored international E.164 digits without leading '+' (e.g. 14155552671, 447911123456, 971501234567)
  if (digits.length >= 11 && digits.length <= 15 && !digits.startsWith("0")) {
    return {
      ok: true,
      normalizedPhone: digits,
      url: `https://wa.me/${digits}`,
    };
  }

  return {
    ok: false,
    reason: "Invalid phone number for WhatsApp. Check country code and digits.",
  };
}

export function buildDirectWhatsAppUrl(
  phone?: string | null,
  normalizedPhone?: string | null
): string | null {
  const result = normalizeWhatsAppPhone(phone, normalizedPhone);
  return "url" in result ? result.url : null;
}

export function handleDirectWhatsAppAnchorClick(
  e: React.MouseEvent<HTMLAnchorElement>,
  phone?: string | null,
  normalizedPhone?: string | null,
  onInvalid?: (reason: string) => void
): boolean {
  e.stopPropagation();
  const result = normalizeWhatsAppPhone(phone, normalizedPhone);
  if ("reason" in result) {
    e.preventDefault();
    onInvalid?.(result.reason);
    return false;
  }
  return true;
}
