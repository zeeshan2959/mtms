/**
 * Generate 12-hour time slot labels between start and end times at a fixed minute interval.
 */
export function generateTimeSlots(startHour24, startMinute, endHour24, endMinute, stepMinutes = 30) {
  const slots = [];
  const startTotal = startHour24 * 60 + startMinute;
  const endTotal = endHour24 * 60 + endMinute;

  for (let total = startTotal; total <= endTotal; total += stepMinutes) {
    const hour24 = Math.floor(total / 60);
    const minute = total % 60;
    const modifier = hour24 >= 12 ? 'PM' : 'AM';
    const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    slots.push(
      `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${modifier}`
    );
  }

  return slots;
}

export const OFFICE_TIMEZONES = [
  {
    id: 'pakistan',
    country: 'Pakistan',
    city: 'Karachi / Islamabad',
    timeZone: 'Asia/Karachi',
    code: 'PK',
    hoursLabel: '12:00 PM – 09:00 PM',
    slots: generateTimeSlots(12, 0, 21, 0, 30),
  },
  {
    id: 'italy',
    country: 'Italy',
    city: 'Rome / Milan',
    timeZone: 'Europe/Rome',
    code: 'IT',
    hoursLabel: '08:00 AM – 05:00 PM',
    slots: generateTimeSlots(8, 0, 17, 0, 30),
  },
];

export function getOfficeByTimeZone(timeZone) {
  return OFFICE_TIMEZONES.find((tz) => tz.timeZone === timeZone) ?? OFFICE_TIMEZONES[0];
}

/**
 * Resolve the initial scheduler timezone, keeping Pakistan as the default
 * unless the visitor's browser is already set to Italy's timezone.
 */
export function getDefaultOfficeTimeZone() {
  if (typeof Intl === 'undefined' || !Intl.DateTimeFormat) {
    return 'Asia/Karachi';
  }
  const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return resolved === 'Europe/Rome' ? 'Europe/Rome' : 'Asia/Karachi';
}

/**
 * Format UTC offset consistently (e.g. "UTC+05:00", "UTC+01:00", "UTC+02:00").
 */
export function getUtcOffsetLabel(timeZone, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
    }).formatToParts(date);
    const raw = parts.find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
    if (raw === 'GMT' || raw === 'UTC') return 'UTC+00:00';
    return raw.replace('GMT', 'UTC');
  } catch {
    return 'UTC';
  }
}

/**
 * Format short timezone abbreviation (e.g. "PKT", "CET", "CEST").
 */
export function getShortTimeZoneAbbrev(timeZone, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    }).formatToParts(date);
    const raw = parts.find((part) => part.type === 'timeZoneName')?.value ?? '';
    if (timeZone === 'Asia/Karachi' && raw.startsWith('GMT')) {
      return 'PKT';
    }
    if (timeZone === 'Europe/Rome' && raw.startsWith('GMT')) {
      return raw === 'GMT+2' ? 'CEST' : 'CET';
    }
    return raw || timeZone;
  } catch {
    return '';
  }
}

/**
 * Format the current wall-clock time for a given IANA timezone.
 */
export function formatLiveOfficeTime(date, timeZone) {
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  const day = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);

  return {
    time,
    day,
    offset: getUtcOffsetLabel(timeZone, date),
    abbrev: getShortTimeZoneAbbrev(timeZone, date),
  };
}

function getTimeZoneOffsetMs(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const readPart = (type) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const utcFromLocal = Date.UTC(
    readPart('year'),
    readPart('month') - 1,
    readPart('day'),
    readPart('hour'),
    readPart('minute'),
    readPart('second')
  );

  return utcFromLocal - date.getTime();
}

/**
 * Parse a 12-hour slot string such as "10:00 AM" into 24-hour components.
 */
export function parse12HourSlot(slot) {
  if (typeof slot !== 'string') return null;
  const normalized = slot.replace(/\s+/g, ' ').trim();
  const match = normalized.match(/^(\d{1,2}):(\d{2})\s(AM|PM)$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const modifier = match[3].toUpperCase();

  if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
  if (modifier === 'PM' && hours < 12) hours += 12;
  if (modifier === 'AM' && hours === 12) hours = 0;
  return { hours, minutes };
}

/**
 * Convert a selected calendar date + 12h slot in sourceTimeZone into
 * an exact UTC Date instant, accounting for daylight saving rules on that date.
 */
export function zonedSlotToDate(calendarDate, slot12h, sourceTimeZone) {
  if (!(calendarDate instanceof Date) || Number.isNaN(calendarDate.getTime())) {
    return null;
  }
  const parsed = parse12HourSlot(slot12h);
  if (!parsed) return null;

  const { hours, minutes } = parsed;
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const day = calendarDate.getDate();

  const approxUtc = new Date(Date.UTC(year, month, day, hours, minutes, 0));
  const offset1 = getTimeZoneOffsetMs(approxUtc, sourceTimeZone);
  const candidate = new Date(approxUtc.getTime() - offset1);
  const offset2 = getTimeZoneOffsetMs(candidate, sourceTimeZone);

  return offset1 === offset2 ? candidate : new Date(approxUtc.getTime() - offset2);
}

/**
 * Return true if the slot on calendarDate in timeZone is at or before referenceDate.
 */
export function isSlotInPast(calendarDate, slot12h, timeZone, referenceDate = new Date()) {
  const instant = zonedSlotToDate(calendarDate, slot12h, timeZone);
  if (!instant) return true;
  return instant.getTime() <= referenceDate.getTime();
}

/**
 * Return the first non-past slot for calendarDate in timeZone, or '' if none remain.
 */
export function getFirstAvailableSlot(calendarDate, timeZone, referenceDate = new Date()) {
  const office = getOfficeByTimeZone(timeZone);
  return office.slots.find((slot) => !isSlotInPast(calendarDate, slot, timeZone, referenceDate)) ?? '';
}

/**
 * Pick the matching (or nearest available) slot when switching between office timezones.
 */
export function resolveSlotForTimeZoneSwitch({
  calendarDate,
  currentSlot,
  fromTimeZone,
  toTimeZone,
  referenceDate = new Date(),
}) {
  const targetOffice = getOfficeByTimeZone(toTimeZone);
  const availableSlots = targetOffice.slots.filter(
    (slot) => !isSlotInPast(calendarDate, slot, toTimeZone, referenceDate)
  );
  if (availableSlots.length === 0) return '';

  const currentInstant = zonedSlotToDate(calendarDate, currentSlot, fromTimeZone);
  if (!currentInstant) return availableSlots[0];

  let bestSlot = availableSlots[0];
  let smallestDiff = Infinity;

  for (const slot of availableSlots) {
    const candidateInstant = zonedSlotToDate(calendarDate, slot, toTimeZone);
    if (!candidateInstant) continue;
    const diff = Math.abs(candidateInstant.getTime() - currentInstant.getTime());
    if (diff < smallestDiff) {
      smallestDiff = diff;
      bestSlot = slot;
    }
  }

  return bestSlot;
}

/**
 * Convert a chosen date + slot from sourceTimeZone into formatted details for targetTimeZone.
 */
export function convertSlotToTimeZone(calendarDate, slot12h, sourceTimeZone, targetTimeZone) {
  const instant = zonedSlotToDate(calendarDate, slot12h, sourceTimeZone);
  if (!instant) return null;

  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: targetTimeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
    .format(instant)
    .replace(/\s+/g, ' ')
    .trim();

  const dateLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: targetTimeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(instant);

  return {
    time,
    dateLabel,
    abbrev: getShortTimeZoneAbbrev(targetTimeZone, instant),
    offset: getUtcOffsetLabel(targetTimeZone, instant),
  };
}
