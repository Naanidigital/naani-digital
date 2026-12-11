// ==============================================================================
// Timezone Utilities for Campaign Scheduling (Gate B & Gate E)
// CRM UI renders and accepts schedules in Asia/Kolkata (IST, UTC+05:30).
// Backend PostgreSQL storage uses canonical UTC TIMESTAMPTZ.
// ==============================================================================

export const CRM_DEFAULT_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000; // +05:30 fixed offset (India has no DST)

/**
 * Returns default date ('YYYY-MM-DD') and time ('HH:mm') strings in Asia/Kolkata,
 * rounded up to at least 15 minutes in the future.
 */
export function getDefaultIstScheduleInputs(nowMs: number = Date.now()): {
  date: string;
  time: string;
  minDate: string;
} {
  // Round up ~30 minutes ahead for sensible scheduling default
  const targetMs = nowMs + 30 * 60 * 1000;
  const roundedMs = Math.ceil(targetMs / (15 * 60 * 1000)) * (15 * 60 * 1000);

  const istTarget = new Date(roundedMs + IST_OFFSET_MS);
  const istNow = new Date(nowMs + IST_OFFSET_MS);

  const pad = (n: number) => String(n).padStart(2, '0');

  const date = `${istTarget.getUTCFullYear()}-${pad(istTarget.getUTCMonth() + 1)}-${pad(istTarget.getUTCDate())}`;
  const time = `${pad(istTarget.getUTCHours())}:${pad(istTarget.getUTCMinutes())}`;
  const minDate = `${istNow.getUTCFullYear()}-${pad(istNow.getUTCMonth() + 1)}-${pad(istNow.getUTCDate())}`;

  return { date, time, minDate };
}

/**
 * Deterministically converts YYYY-MM-DD and HH:mm in Asia/Kolkata (UTC+05:30)
 * into a canonical UTC ISO 8601 string.
 */
export function convertIstDateTimeToUtcIso(dateStr: string, timeStr: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(timeStr)) return null;

  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute, sec = 0] = timeStr.split(':').map(Number);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || sec > 59) {
    return null;
  }

  // Construct UTC midnight/wallclock then subtract IST +05:30 offset
  const wallUtcMs = Date.UTC(year, month - 1, day, hour, minute, sec, 0);
  // Verify date didn't overflow (e.g. Feb 30 -> Mar 2)
  const check = new Date(wallUtcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const actualUtcMs = wallUtcMs - IST_OFFSET_MS;
  return new Date(actualUtcMs).toISOString();
}

/**
 * Formats a UTC ISO timestamp for clear human display in Asia/Kolkata (IST).
 */
export function formatUtcInIst(isoUtc: string | null | undefined): string {
  if (!isoUtc) return '—';
  const parsed = new Date(isoUtc);
  if (Number.isNaN(parsed.getTime())) return 'Invalid timestamp';

  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: CRM_DEFAULT_TIMEZONE,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(parsed);
    return `${formatted} IST`;
  } catch {
    return `${parsed.toISOString()} UTC`;
  }
}

export interface ScheduleValidationResult {
  isValid: boolean;
  scheduledAtUtc: string | null;
  scheduledIstDisplay: string;
  error?: string;
}

/**
 * Validates that an Asia/Kolkata schedule date/time is syntactically valid and
 * sufficiently in the future (minimum 2 minutes ahead to avoid race with minute cron).
 */
export function validateFutureIstSchedule(
  dateStr: string,
  timeStr: string,
  nowMs: number = Date.now()
): ScheduleValidationResult {
  const utcIso = convertIstDateTimeToUtcIso(dateStr, timeStr);
  if (!utcIso) {
    return {
      isValid: false,
      scheduledAtUtc: null,
      scheduledIstDisplay: 'Invalid date or time',
      error: 'Please enter a valid future date and time in Asia/Kolkata (IST).',
    };
  }

  const targetMs = new Date(utcIso).getTime();
  const minFutureMs = nowMs + 60 * 1000; // At least 1 minute in the future
  if (targetMs < minFutureMs) {
    return {
      isValid: false,
      scheduledAtUtc: utcIso,
      scheduledIstDisplay: formatUtcInIst(utcIso),
      error: 'Scheduled execution time must be at least 1 minute in the future (Asia/Kolkata).',
    };
  }

  // Reject absurd > 365 days ahead
  const maxFutureMs = nowMs + 365 * 24 * 60 * 60 * 1000;
  if (targetMs > maxFutureMs) {
    return {
      isValid: false,
      scheduledAtUtc: utcIso,
      scheduledIstDisplay: formatUtcInIst(utcIso),
      error: 'Scheduled execution time cannot exceed 365 days from now.',
    };
  }

  return {
    isValid: true,
    scheduledAtUtc: utcIso,
    scheduledIstDisplay: formatUtcInIst(utcIso),
  };
}
