import { useState, useMemo, useEffect, useRef } from 'react';
import { Clock, Video, Calendar, ChevronLeft, ChevronRight, ArrowLeft, CheckCircle2, Globe } from 'lucide-react';
import imgLogo from '/Logo.svg';
import {
  OFFICE_TIMEZONES,
  getDefaultOfficeTimeZone,
  getOfficeByTimeZone,
  formatLiveOfficeTime,
  convertSlotToTimeZone,
  isSlotInPast,
  getFirstAvailableSlot,
  resolveSlotForTimeZoneSwitch,
} from '../../lib/timezoneUtils';
import { sendContactEmail, buildMailtoHref } from '../../lib/sendContactEmail';
import {
  NOTES_MAX_LENGTH,
  validateSchedulerField,
  validateSchedulerDetails,
} from '../../lib/formValidation';
import {
  getDefaultCountryIsoForTimeZone,
  formatFullPhoneNumber,
} from '../../lib/countryCodes';
import FormStatusBanner from './FormStatusBanner';
import FieldError from './FieldError';
import PhoneNumberField from './PhoneNumberField';

const DAYS_OF_WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const SCHEDULER_FIELD_ORDER = ['name', 'email', 'phone', 'notes'];

function createInitialFormData(timeZone) {
  return {
    name: '',
    email: '',
    phoneCountry: getDefaultCountryIsoForTimeZone(timeZone),
    phone: '',
    notes: '',
  };
}

const INPUT_BASE_CLASS =
  'w-full rounded-xl border bg-white/[0.08] px-4 py-2.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl transition placeholder:text-white/45 focus:bg-white/[0.12] focus:outline-none focus:ring-2';

function getInputClassName(hasError) {
  return `${INPUT_BASE_CLASS} ${
    hasError
      ? 'border-rose-400/75 focus:border-rose-400 focus:ring-rose-400/25'
      : 'border-white/15 hover:border-white/25 focus:border-[#70d2e3]/65 focus:ring-[#70d2e3]/20'
  }`;
}

function getDefaultBookingDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d;
}

export default function CalendlyEmbed({ className = '', style = {} }) {
  const [selectedTimeZone, setSelectedTimeZone] = useState(getDefaultOfficeTimeZone);
  const [selectedDate, setSelectedDate] = useState(getDefaultBookingDate);
  const [currentDate, setCurrentDate] = useState(() => {
    const initial = getDefaultBookingDate();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  const [now, setNow] = useState(() => new Date());
  const [selectedTime, setSelectedTime] = useState(() =>
    getFirstAvailableSlot(getDefaultBookingDate(), getDefaultOfficeTimeZone(), new Date())
  );
  const [step, setStep] = useState('datetime'); // 'datetime' | 'details' | 'confirmed'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [slotError, setSlotError] = useState('');

  const [formData, setFormData] = useState(() => createInitialFormData(getDefaultOfficeTimeZone()));
  const [hasManualPhoneCountry, setHasManualPhoneCountry] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [touchedFields, setTouchedFields] = useState({});
  const fieldRefs = useRef({});

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const activeOffice = useMemo(
    () => getOfficeByTimeZone(selectedTimeZone),
    [selectedTimeZone]
  );

  const pairedOffice = useMemo(
    () => OFFICE_TIMEZONES.find((tz) => tz.timeZone !== selectedTimeZone) ?? OFFICE_TIMEZONES[1],
    [selectedTimeZone]
  );

  const liveOfficeClocks = useMemo(
    () =>
      OFFICE_TIMEZONES.map((tz) => ({
        ...tz,
        live: formatLiveOfficeTime(now, tz.timeZone),
      })),
    [now]
  );

  // Calendar calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthName = currentDate.toLocaleString('default', { month: 'long' });

  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    // Adjust so 0 is Monday
    const startOffset = (firstDayIndex + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];

    // Prev month overflow
    for (let i = startOffset - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, daysInPrevMonth - i),
        isCurrentMonth: false,
        isPast: true,
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const isPast = d < today;
      days.push({
        date: d,
        isCurrentMonth: true,
        isPast,
      });
    }

    // Next month overflow
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      days.push({
        date: new Date(year, month + 1, i),
        isCurrentMonth: false,
        isPast: false,
      });
    }

    return days;
  }, [year, month]);

  const isPrevMonthDisabled = useMemo(() => {
    const today = new Date();
    return (
      year < today.getFullYear() ||
      (year === today.getFullYear() && month <= today.getMonth())
    );
  }, [year, month]);

  const handlePrevMonth = () => {
    if (isPrevMonthDisabled) return;
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const isSameDay = (d1, d2) => {
    if (!d1 || !d2) return false;
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  };

  const slotStates = useMemo(
    () =>
      activeOffice.slots.map((slot) => ({
        slot,
        isPast: isSlotInPast(selectedDate, slot, selectedTimeZone, now),
      })),
    [activeOffice.slots, selectedDate, selectedTimeZone, now]
  );

  const hasAvailableSlot = slotStates.some((item) => !item.isPast);

  const handleDateSelect = (nextDate) => {
    setSelectedDate(nextDate);
    setSlotError('');
    const currentStillValid =
      selectedTime &&
      activeOffice.slots.includes(selectedTime) &&
      !isSlotInPast(nextDate, selectedTime, selectedTimeZone, now);
    if (!currentStillValid) {
      setSelectedTime(getFirstAvailableSlot(nextDate, selectedTimeZone, now));
    }
  };

  const handleTimeZoneChange = (nextTimeZone) => {
    if (nextTimeZone === selectedTimeZone) return;
    const nextSlot = resolveSlotForTimeZoneSwitch({
      calendarDate: selectedDate,
      currentSlot: selectedTime,
      fromTimeZone: selectedTimeZone,
      toTimeZone: nextTimeZone,
      referenceDate: now,
    });
    setSelectedTimeZone(nextTimeZone);
    setSelectedTime(nextSlot);
    setSlotError('');
    if (!hasManualPhoneCountry) {
      const nextCountry = getDefaultCountryIsoForTimeZone(nextTimeZone);
      const nextFormData = { ...formData, phoneCountry: nextCountry };
      setFormData(nextFormData);
      if (touchedFields.phone || fieldErrors.phone || formData.phone) {
        setFieldErrors((prev) => ({
          ...prev,
          phone: validateSchedulerField('phone', formData.phone, nextFormData),
        }));
      }
    }
  };

  const handleNextStep = () => {
    const currentNow = new Date();
    if (!selectedDate || !selectedTime || isSlotInPast(selectedDate, selectedTime, selectedTimeZone, currentNow)) {
      const fallback = getFirstAvailableSlot(selectedDate, selectedTimeZone, currentNow);
      if (fallback !== selectedTime) {
        setSelectedTime(fallback);
      }
      setSlotError(
        fallback
          ? 'Your previously selected slot has passed. Please pick an available time slot.'
          : 'All slots for this date have passed. Please choose another date.'
      );
      return;
    }

    setSlotError('');
    setSubmitError(null);
    setStep('details');
  };

  const formattedSelectedDate = useMemo(() => {
    if (!selectedDate) return '';
    return selectedDate.toLocaleDateString('default', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [selectedDate]);

  const slotSummary = useMemo(() => {
    if (!selectedDate || !selectedTime) return null;

    const activeSlot = convertSlotToTimeZone(
      selectedDate,
      selectedTime,
      selectedTimeZone,
      selectedTimeZone
    );
    const pairedSlot = convertSlotToTimeZone(
      selectedDate,
      selectedTime,
      selectedTimeZone,
      pairedOffice.timeZone
    );
    const pakistanSlot = convertSlotToTimeZone(
      selectedDate,
      selectedTime,
      selectedTimeZone,
      'Asia/Karachi'
    );
    const italySlot = convertSlotToTimeZone(
      selectedDate,
      selectedTime,
      selectedTimeZone,
      'Europe/Rome'
    );

    if (!activeSlot || !pairedSlot || !pakistanSlot || !italySlot) return null;
    return { activeSlot, pairedSlot, pakistanSlot, italySlot };
  }, [selectedDate, selectedTime, selectedTimeZone, pairedOffice.timeZone]);

  const handleFieldChange = (field, value) => {
    const nextFormData = { ...formData, [field]: value };
    setFormData(nextFormData);
    if (submitError) {
      setSubmitError(null);
    }
    if (touchedFields[field] || fieldErrors[field]) {
      const nextError = validateSchedulerField(field, value, nextFormData);
      setFieldErrors((prev) => ({ ...prev, [field]: nextError }));
    }
  };

  const handlePhoneCountryChange = (nextCountryIso) => {
    setHasManualPhoneCountry(true);
    const nextFormData = { ...formData, phoneCountry: nextCountryIso };
    setFormData(nextFormData);
    if (submitError) {
      setSubmitError(null);
    }
    if (touchedFields.phone || fieldErrors.phone || formData.phone) {
      const nextError = validateSchedulerField('phone', formData.phone, nextFormData);
      setFieldErrors((prev) => ({ ...prev, phone: nextError }));
    }
  };

  const handleFieldBlur = (field) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
    const nextError = validateSchedulerField(field, formData[field], formData);
    setFieldErrors((prev) => ({ ...prev, [field]: nextError }));
  };

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    const currentNow = new Date();
    if (
      !selectedDate ||
      !selectedTime ||
      !slotSummary ||
      isSlotInPast(selectedDate, selectedTime, selectedTimeZone, currentNow)
    ) {
      setSlotError('Please select a valid upcoming date and time slot.');
      setStep('datetime');
      return;
    }

    const { isValid, errors } = validateSchedulerDetails(formData);
    setTouchedFields({ name: true, email: true, phone: true, notes: true });
    setFieldErrors(errors);

    if (!isValid) {
      const firstInvalidField = SCHEDULER_FIELD_ORDER.find((field) => Boolean(errors[field]));
      if (firstInvalidField) {
        fieldRefs.current[firstInvalidField]?.focus();
      }
      return;
    }

    setIsSubmitting(true);

    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPhone = formatFullPhoneNumber(formData.phoneCountry, formData.phone);
    const trimmedNotes = formData.notes.trim() || 'No additional notes provided.';
    const pakistanTimeLabel = `${slotSummary.pakistanSlot.time} (${slotSummary.pakistanSlot.dateLabel}, ${slotSummary.pakistanSlot.offset})`;
    const italyTimeLabel = `${slotSummary.italySlot.time} (${slotSummary.italySlot.dateLabel}, ${slotSummary.italySlot.offset})`;
    const subject = `New Engineering Meeting Request: ${trimmedName} (${formattedSelectedDate}, ${selectedTime} ${activeOffice.country})`;

    const mailtoHref = buildMailtoHref(subject, {
      Name: trimmedName,
      Email: trimmedEmail,
      Phone: trimmedPhone,
      'Selected Date': formattedSelectedDate,
      'Selected Time Zone': `${activeOffice.country} (${activeOffice.timeZone})`,
      'Pakistan Time (PKT)': pakistanTimeLabel,
      'Italy Time (Rome)': italyTimeLabel,
      Notes: trimmedNotes,
    });

    try {
      const payload = new FormData();
      payload.append('name', trimmedName);
      payload.append('email', trimmedEmail);
      payload.append('phone', trimmedPhone);
      payload.append('selected_date', formattedSelectedDate);
      payload.append(
        'selected_time_zone',
        `${activeOffice.country} (${activeOffice.timeZone})`
      );
      payload.append(
        'requested_time',
        `${selectedTime} (${slotSummary.activeSlot.abbrev}, ${slotSummary.activeSlot.offset})`
      );
      payload.append('pakistan_time', pakistanTimeLabel);
      payload.append('italy_time', italyTimeLabel);
      payload.append('notes', trimmedNotes);
      payload.append('subject', subject);
      payload.append('from_name', 'MTMS Engineering Scheduler');

      await sendContactEmail(payload);
      setStep('confirmed');
    } catch (error) {
      setSubmitError({
        type: 'error',
        text: error?.message || 'Unexpected error while sending scheduling request.',
        mailtoHref,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`calendly-outer-card group relative mx-auto w-full max-w-[940px] overflow-hidden rounded-[24px] border border-white/20 bg-[radial-gradient(ellipse_at_100%_0%,rgba(85,182,200,0.22),transparent_48%),radial-gradient(ellipse_at_0%_100%,rgba(35,118,140,0.18),transparent_50%),linear-gradient(135deg,rgba(255,255,255,0.14),rgba(8,18,32,0.72)_48%,rgba(20,68,87,0.52))] shadow-[0_24px_70px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-2xl transition-all duration-500 hover:border-[#70d2e3]/45 ${className}`}
      style={style}
    >
      {/* Top specular reflection line */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 z-10 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"
      />

      {/* Decorative ambient glowing orbs */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-28 z-0 h-80 w-80 rounded-full bg-cyan-300/10 blur-[90px] transition-opacity duration-500 group-hover:opacity-80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 left-0 z-0 h-72 w-72 rounded-full bg-sky-500/[0.08] blur-[90px]"
      />

      {/* Main 2-Column Container */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-[340px_1fr] divide-y md:divide-y-0 md:divide-x divide-white/10 min-h-[640px]">
        {/* Left Column: Meeting Branding & Details */}
        <div className="flex flex-col justify-between p-6 sm:p-8">
          <div>
            {/* Website Logo — exact MTMS asset */}
            <div className="mb-6 flex items-center">
              <img
                src={imgLogo}
                alt="MTMS Engineering"
                className="h-[26px] max-w-[140px] w-auto object-contain block"
              />
            </div>

            {/* Host Details */}
            {/* <div className="mb-5 flex items-center gap-3">
              <div className="h-11 w-11 shrink-0 rounded-full border border-white/25 bg-gradient-to-tr from-[#55B6C8]/40 to-white/15 p-0.5 shadow-md flex items-center justify-center font-bold text-white text-xs">
                MTMS
              </div>
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-white/55 font-display font-semibold truncate">
                  MTMS Engineering
                </p>
                <p className="text-sm font-semibold text-white truncate">
                  Engineering Team
                </p>
              </div>
            </div> */}

            {/* Meeting Title */}
            <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug font-display mb-4">
              Discussion with MTMS Engineering Team
            </h2>

            {/* Meeting Metadata */}
            <div className="space-y-3 text-sm text-white/80 font-sans mb-6">
              <div className="flex items-center gap-2.5">
                <Clock size={16} className="text-[#70d2e3] shrink-0" />
                <span>30 min</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Video size={16} className="text-[#70d2e3] shrink-0 mt-0.5" />
                <span className="leading-tight text-white/75">
                  Web conferencing details provided upon confirmation.
                </span>
              </div>

              {/* Selected Slot Badge if selected */}
              {selectedDate && selectedTime && slotSummary && (
                <div className="flex items-start gap-2.5 text-[#9ef0fa] pt-3 border-t border-white/10 font-medium">
                  <Calendar size={16} className="text-[#70d2e3] shrink-0 mt-0.5" />
                  <div className="leading-tight space-y-1">
                    <p>{formattedSelectedDate}</p>
                    <p className="text-xs text-[#70d2e3]">
                      {slotSummary.activeSlot.time} · {activeOffice.country} ({slotSummary.activeSlot.abbrev}, {slotSummary.activeSlot.offset})
                    </p>
                    <p className="text-[11px] text-white/60 font-normal">
                      {pairedOffice.country}: {slotSummary.pairedSlot.time} · {slotSummary.pairedSlot.dateLabel} ({slotSummary.pairedSlot.offset})
                    </p>
                  </div>
                </div>
              )}

              {/* Live Office Clocks: Pakistan & Italy */}
              <div className="pt-3 border-t border-white/10">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50 mb-2">
                  Office Time Zones
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {liveOfficeClocks.map((office) => {
                    const isActive = office.timeZone === selectedTimeZone;
                    return (
                      <div
                        key={office.id}
                        className={`rounded-xl border px-2.5 py-2 transition ${
                          isActive
                            ? 'border-[#70d2e3]/50 bg-[#70d2e3]/10'
                            : 'border-white/10 bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold text-white">{office.country}</span>
                          <span className="text-[10px] text-[#70d2e3]">{office.live.abbrev}</span>
                        </div>
                        <p className="text-xs font-semibold text-white/90 mt-0.5 tabular-nums">
                          {office.live.time}
                        </p>
                        <p className="text-[10px] text-white/50">
                          {office.live.offset}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Short description */}
            <p className="text-xs text-white/60 leading-relaxed font-sans">
              Connect directly with our engineering leadership to review system requirements, technical architectures, and medical simulation specifications.
            </p>
          </div>

          <div className="mt-8 pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-white/45 font-sans">
            <span>MTMS Engineering</span>
            <span className="text-[#70d2e3]/75 font-medium">Verified Partner</span>
          </div>
        </div>

        {/* Right Column: Interactive Scheduling or Details Form */}
        <div className="p-6 sm:p-8 flex flex-col justify-between">
          {/* STEP 1: Date & Time Picker */}
          {step === 'datetime' && (
            <div>
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-semibold text-white font-display">
                  Select a Date &amp; Time
                </h3>
              </div>

              {/* Month Navigation */}
              <div className="flex items-center justify-between mb-3 px-1">
                <h4 className="text-sm font-semibold text-white font-sans">
                  {monthName} {year}
                </h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isPrevMonthDisabled}
                    onClick={handlePrevMonth}
                    aria-label="Previous Month"
                    className="p-1.5 rounded-lg border border-white/15 bg-white/[0.05] text-white/75 hover:bg-white/15 hover:text-white transition disabled:opacity-25 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="Next Month"
                    className="p-1.5 rounded-lg border border-white/15 bg-white/[0.05] text-white/75 hover:bg-white/15 hover:text-white transition"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {/* Calendar Grid Header */}
              <div className="grid grid-cols-7 gap-1 text-center mb-1">
                {DAYS_OF_WEEK.map((d) => (
                  <span key={d} className="text-[10px] font-semibold text-white/45 tracking-wider py-1">
                    {d}
                  </span>
                ))}
              </div>

              {/* Calendar Days */}
              <div className="grid grid-cols-7 gap-1.5 text-center font-sans">
                {calendarDays.map((item, idx) => {
                  const isSelected = isSameDay(item.date, selectedDate);
                  const isCurrent = item.isCurrentMonth;
                  const isPast = item.isPast;

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!isCurrent || isPast}
                      onClick={() => handleDateSelect(item.date)}
                      className={`h-9 w-full rounded-xl text-xs font-semibold transition-all duration-200 flex items-center justify-center ${
                        isSelected
                          ? 'bg-[#70d2e3] text-[#06070c] shadow-[0_0_16px_rgba(112,210,227,0.55)] scale-105'
                          : isCurrent && !isPast
                          ? 'text-white/90 hover:bg-white/15 hover:text-white border border-transparent hover:border-white/20'
                          : 'text-white/20 cursor-not-allowed opacity-35'
                      }`}
                    >
                      {item.date.getDate()}
                    </button>
                  );
                })}
              </div>

              {/* Time Slots Section */}
              <div className="mt-6 pt-5 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 font-sans">
                  <p className="text-xs font-semibold text-white/80">
                    Available Slots for {selectedDate.toLocaleDateString('default', { month: 'short', day: 'numeric' })}
                  </p>
                  <span className="text-[11px] font-medium text-[#70d2e3]">
                    {activeOffice.country} · {activeOffice.hoursLabel} · 30 min
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
                  {slotStates.map(({ slot, isPast }) => {
                    const isPicked = !isPast && slot === selectedTime;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={isPast}
                        onClick={() => {
                          setSelectedTime(slot);
                          setSlotError('');
                        }}
                        className={`rounded-xl px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-all duration-200 border ${
                          isPast
                            ? 'border-white/10 bg-white/[0.03] text-white/25 cursor-not-allowed line-through'
                            : isPicked
                            ? 'border-[#70d2e3] bg-[#70d2e3]/20 text-[#9ef0fa] shadow-[inset_0_1px_0_rgba(112,210,227,0.4)]'
                            : 'border-white/15 bg-white/[0.06] text-white/85 hover:border-white/30 hover:bg-white/[0.12]'
                        }`}
                        style={{ fontFamily: 'Poppins, sans-serif' }}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
                {!hasAvailableSlot && (
                  <p className="mt-2.5 text-xs text-amber-200/90 font-sans">
                    All {activeOffice.country} slots for today have passed. Please choose an upcoming date.
                  </p>
                )}
                <FieldError id="scheduler-slot-error" message={slotError} />
              </div>

              {/* Time Zone Selector: Pakistan & Italy */}
              <div className="mt-5 pt-4 border-t border-white/10 font-sans">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
                    <Globe size={13} className="text-[#70d2e3]" />
                    Time Zone
                  </span>
                  <span className="text-[11px] text-white/50">Pakistan &amp; Italy</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {liveOfficeClocks.map((office) => {
                    const isActive = office.timeZone === selectedTimeZone;
                    return (
                      <button
                        key={office.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => handleTimeZoneChange(office.timeZone)}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all duration-200 ${
                          isActive
                            ? 'border-[#70d2e3] bg-[#70d2e3]/20 text-white shadow-[inset_0_1px_0_rgba(112,210,227,0.35)]'
                            : 'border-white/15 bg-white/[0.06] text-white/80 hover:border-white/30 hover:bg-white/[0.12]'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-semibold leading-tight">{office.country}</p>
                          <p className="text-[10px] text-white/55 mt-0.5">
                            {office.city} · {office.live.offset}
                          </p>
                          <p className="text-[10px] text-[#70d2e3]/85 mt-0.5">
                            Slots: {office.hoursLabel}
                          </p>
                        </div>
                        <span className={`text-xs font-semibold tabular-nums ${isActive ? 'text-[#9ef0fa]' : 'text-white/75'}`}>
                          {office.live.time}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Next Button */}
              <button
                type="button"
                disabled={!hasAvailableSlot}
                onClick={handleNextStep}
                className="mt-6 w-full rounded-full border border-white/35 bg-[linear-gradient(120deg,rgba(85,182,200,0.45),rgba(17,66,85,0.7))] py-2.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-xl transition-all duration-300 hover:border-[#70d2e3]/70 hover:shadow-[0_14px_32px_rgba(0,0,0,0.28),0_0_20px_rgba(85,182,200,0.2)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-45"
                style={{ fontFamily: 'Poppins, sans-serif' }}
              >
                Next: Enter Details
              </button>
            </div>
          )}

          {/* STEP 2: Enter Details Form (Styled like ContactForm) */}
          {step === 'details' && (
            <div>
              <button
                type="button"
                onClick={() => {
                  setSubmitError(null);
                  setStep('datetime');
                }}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#70d2e3] hover:text-cyan-200 transition-colors mb-4 font-sans"
              >
                <ArrowLeft size={14} /> Back to calendar
              </button>

              <h3 className="text-lg font-semibold text-white font-display mb-1">
                Enter Details
              </h3>
              <p className="text-xs text-white/60 mb-5 font-sans">
                Please enter your details to reserve this discussion slot.
              </p>

              <form noValidate onSubmit={handleScheduleSubmit} className="flex flex-col gap-3 font-sans">
                <div>
                  <label htmlFor="scheduler-name" className="block text-xs font-medium text-white/80 mb-1">
                    Name *
                  </label>
                  <input
                    id="scheduler-name"
                    ref={(el) => {
                      fieldRefs.current.name = el;
                    }}
                    required
                    type="text"
                    autoComplete="name"
                    value={formData.name}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    onBlur={() => handleFieldBlur('name')}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'scheduler-name-error' : undefined}
                    placeholder="Your Full Name"
                    className={getInputClassName(Boolean(fieldErrors.name))}
                    style={{ fontFamily: 'Poppins, sans-serif' }}
                  />
                  <FieldError id="scheduler-name-error" message={fieldErrors.name} />
                </div>

                <div>
                  <label htmlFor="scheduler-email" className="block text-xs font-medium text-white/80 mb-1">
                    Email *
                  </label>
                  <input
                    id="scheduler-email"
                    ref={(el) => {
                      fieldRefs.current.email = el;
                    }}
                    required
                    type="email"
                    autoComplete="email"
                    value={formData.email}
                    onChange={(e) => handleFieldChange('email', e.target.value)}
                    onBlur={() => handleFieldBlur('email')}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'scheduler-email-error' : undefined}
                    placeholder="your.email@example.com"
                    className={getInputClassName(Boolean(fieldErrors.email))}
                    style={{ fontFamily: 'Poppins, sans-serif' }}
                  />
                  <FieldError id="scheduler-email-error" message={fieldErrors.email} />
                </div>

                <div>
                  <label htmlFor="scheduler-phone" className="block text-xs font-medium text-white/80 mb-1">
                    Phone Number (Optional)
                  </label>
                  <PhoneNumberField
                    id="scheduler-phone"
                    name="phone"
                    countryIso={formData.phoneCountry}
                    onCountryChange={handlePhoneCountryChange}
                    value={formData.phone}
                    onChange={(digits) => handleFieldChange('phone', digits)}
                    onBlur={() => handleFieldBlur('phone')}
                    hasError={Boolean(fieldErrors.phone)}
                    describedBy={fieldErrors.phone ? 'scheduler-phone-error' : undefined}
                    inputRef={(el) => {
                      fieldRefs.current.phone = el;
                    }}
                  />
                  <FieldError id="scheduler-phone-error" message={fieldErrors.phone} />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="scheduler-notes" className="block text-xs font-medium text-white/80">
                      Please share anything that will help prepare for our meeting.
                    </label>
                    {formData.notes.length > 0 && (
                      <span
                        className={`text-[11px] tabular-nums ${
                          formData.notes.trim().length > NOTES_MAX_LENGTH
                            ? 'text-rose-300'
                            : 'text-white/45'
                        }`}
                      >
                        {formData.notes.trim().length}/{NOTES_MAX_LENGTH}
                      </span>
                    )}
                  </div>
                  <textarea
                    id="scheduler-notes"
                    ref={(el) => {
                      fieldRefs.current.notes = el;
                    }}
                    rows={3}
                    value={formData.notes}
                    onChange={(e) => handleFieldChange('notes', e.target.value)}
                    onBlur={() => handleFieldBlur('notes')}
                    aria-invalid={Boolean(fieldErrors.notes)}
                    aria-describedby={fieldErrors.notes ? 'scheduler-notes-error' : undefined}
                    placeholder="Brief agenda, topics, or system requirements..."
                    className={`${getInputClassName(Boolean(fieldErrors.notes))} resize-none`}
                    style={{ fontFamily: 'Poppins, sans-serif' }}
                  />
                  <FieldError id="scheduler-notes-error" message={fieldErrors.notes} />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-2 w-full rounded-full border border-white/35 bg-[linear-gradient(120deg,rgba(85,182,200,0.45),rgba(17,66,85,0.7))] py-2.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-xl transition-all duration-300 hover:border-[#70d2e3]/70 hover:shadow-[0_14px_32px_rgba(0,0,0,0.28),0_0_20px_rgba(85,182,200,0.2)] focus:outline-none disabled:opacity-50"
                  style={{ fontFamily: 'Poppins, sans-serif' }}
                >
                  {isSubmitting ? 'Sending Request...' : 'Schedule Event'}
                </button>

                <FormStatusBanner status={submitError} />
              </form>
            </div>
          )}

          {/* STEP 3: Confirmed Screen */}
          {step === 'confirmed' && (
            <div className="flex flex-col items-center justify-center text-center h-full py-8 font-sans">
              <div className="relative mb-5 flex h-16 w-16 items-center justify-center">
                <div className="absolute h-full w-full animate-ping rounded-full bg-[#70d2e3]/20" />
                <CheckCircle2 size={56} className="text-[#70d2e3] relative z-10" />
              </div>

              <h3 className="text-xl sm:text-2xl font-bold text-white font-display mb-2">
                Meeting Request Sent!
              </h3>
              <p className="text-sm text-white/70 max-w-sm mb-6 leading-relaxed">
                Your discussion request for{' '}
                <span className="text-[#9ef0fa] font-semibold">{formData.email}</span> has been emailed to MTMS Engineering.
              </p>

              {slotSummary && (
                <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-white/[0.06] p-4 text-left space-y-2 mb-6">
                  <div className="flex items-center gap-2 text-xs text-white/80">
                    <Calendar size={14} className="text-[#70d2e3]" />
                    <span>{formattedSelectedDate}</span>
                  </div>
                  <div className="flex items-start gap-2 text-xs text-white/80">
                    <Clock size={14} className="text-[#70d2e3] shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p>Pakistan: {slotSummary.pakistanSlot.time} ({slotSummary.pakistanSlot.dateLabel}, {slotSummary.pakistanSlot.offset})</p>
                      <p className="text-white/65">Italy: {slotSummary.italySlot.time} ({slotSummary.italySlot.dateLabel}, {slotSummary.italySlot.offset})</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-white/80">
                    <Video size={14} className="text-[#70d2e3]" />
                    <span>Web conferencing link will be sent prior to call</span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  const resetNow = new Date();
                  setSubmitError(null);
                  setSlotError('');
                  setFieldErrors({});
                  setTouchedFields({});
                  setStep('datetime');
                  setHasManualPhoneCountry(false);
                  setFormData(createInitialFormData(selectedTimeZone));
                  setSelectedTime(
                    getFirstAvailableSlot(selectedDate, selectedTimeZone, resetNow)
                  );
                }}
                className="text-xs font-semibold text-[#70d2e3] hover:underline transition"
              >
                Schedule another meeting
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
