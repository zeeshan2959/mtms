export const OFFICE_TIMEZONES = [
  {
    id: 'pakistan',
    country: 'Pakistan',
    city: 'Karachi / Islamabad',
    timeZone: 'Asia/Karachi',
    code: 'PK',
  },
  {
    id: 'italy',
    country: 'Italy',
    city: 'Rome / Milan',
    timeZone: 'Europe/Rome',
    code: 'IT',
  },
];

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
  const [rawTime, modifier] = slot.split(' ');
  let [hours, minutes] = rawTime.split(':').map(Number);
  if (modifier === 'PM' && hours < 12) hours += 12;
  if (modifier === 'AM' && hours === 12) hours = 0;
  return { hours, minutes };
}

/**
 * Convert a selected calendar date + 12h slot in sourceTimeZone into
 * an exact UTC Date instant, accounting for daylight saving rules on that date.
 */
export function zonedSlotToDate(calendarDate, slot12h, sourceTimeZone) {
  const { hours, minutes } = parse12HourSlot(slot12h);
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
 * Convert a chosen date + slot from sourceTimeZone into formatted details for targetTimeZone.
 */
export function convertSlotToTimeZone(calendarDate, slot12h, sourceTimeZone, targetTimeZone) {
  const instant = zonedSlotToDate(calendarDate, slot12h, sourceTimeZone);

  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: targetTimeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(instant);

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
