import React, { useState, useRef } from 'react';
import { sendContactEmail, buildMailtoHref } from '../../lib/sendContactEmail';
import {
  MESSAGE_MAX_LENGTH,
  validateContactField,
  validateContactInquiry,
} from '../../lib/formValidation';
import { getDefaultOfficeTimeZone } from '../../lib/timezoneUtils';
import {
  getDefaultCountryIsoForTimeZone,
  formatFullPhoneNumber,
} from '../../lib/countryCodes';
import FormStatusBanner from './FormStatusBanner';
import FieldError from './FieldError';
import PhoneNumberField from './PhoneNumberField';

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB FormSubmit limit
const CONTACT_FIELD_ORDER = [
  'full_name',
  'number',
  'email',
  'company_name',
  'designation',
  'message',
  'terms',
];

function createInitialContactValues() {
  return {
    full_name: '',
    phoneCountry: getDefaultCountryIsoForTimeZone(getDefaultOfficeTimeZone()),
    number: '',
    email: '',
    company_name: '',
    designation: '',
    message: '',
    terms: false,
  };
}

const INPUT_BASE_CLASS =
  'w-full rounded-xl border bg-white/[0.08] px-4 py-2.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl transition placeholder:text-white/55 focus:bg-white/[0.12] focus:outline-none focus:ring-2 2xl:px-[23px] 2xl:py-[12px] 2xl:text-base';

function getInputClassName(hasError) {
  return `${INPUT_BASE_CLASS} ${
    hasError
      ? 'border-rose-400/75 focus:border-rose-400 focus:ring-rose-400/25'
      : 'border-white/15 hover:border-white/25 focus:border-[#70d2e3]/65 focus:ring-[#70d2e3]/20'
  }`;
}

const POPPINS_FONT = { fontFamily: 'Poppins, sans-serif' };

function ContactForm() {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [values, setValues] = useState(createInitialContactValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [touchedFields, setTouchedFields] = useState({});
  const fieldRefs = useRef({});

  const handleFieldChange = (field, nextValue) => {
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);
    if (status?.type === 'error') {
      setStatus(null);
    }
    if (touchedFields[field] || fieldErrors[field]) {
      const nextError = validateContactField(field, nextValue, nextValues);
      setFieldErrors((prev) => ({ ...prev, [field]: nextError }));
    }
  };

  const handlePhoneCountryChange = (nextCountryIso) => {
    const nextValues = { ...values, phoneCountry: nextCountryIso };
    setValues(nextValues);
    if (status?.type === 'error') {
      setStatus(null);
    }
    if (touchedFields.number || fieldErrors.number || values.number) {
      const nextError = validateContactField('number', values.number, nextValues);
      setFieldErrors((prev) => ({ ...prev, number: nextError }));
    }
  };

  const handleFieldBlur = (field) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
    const nextError = validateContactField(field, values[field], values);
    setFieldErrors((prev) => ({ ...prev, [field]: nextError }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);

    const { isValid, errors } = validateContactInquiry(values);
    const allTouched = CONTACT_FIELD_ORDER.reduce((acc, key) => {
      acc[key] = true;
      return acc;
    }, {});
    setTouchedFields(allTouched);
    setFieldErrors(errors);

    if (!isValid) {
      const firstInvalidField = CONTACT_FIELD_ORDER.find((field) => Boolean(errors[field]));
      if (firstInvalidField) {
        fieldRefs.current[firstInvalidField]?.focus();
      }
      return;
    }

    const form = e.target;
    const rawData = new FormData(form);
    const attachment = rawData.get('attachment');
    if (attachment instanceof File && attachment.size > MAX_ATTACHMENT_BYTES) {
      setStatus({ type: 'error', text: 'Attachment size must be 10 MB or smaller.' });
      return;
    }

    setLoading(true);

    const fullName = values.full_name.trim();
    const formattedPhone = formatFullPhoneNumber(values.phoneCountry, values.number);
    const email = values.email.trim();
    const companyName = values.company_name.trim();
    const designation = values.designation.trim();
    const message = values.message.trim();

    const subject = `New Contact Inquiry from ${fullName} — MTMS Engineering`;
    const mailtoHref = buildMailtoHref(subject, {
      Name: fullName,
      Phone: formattedPhone,
      Email: email,
      Company: companyName || 'Not provided',
      Designation: designation || 'Not provided',
      Message: message || 'No message provided.',
    });

    const submissionData = new FormData();
    submissionData.append('name', fullName);
    submissionData.append('phone', formattedPhone);
    submissionData.append('email', email);
    submissionData.append('company_name', companyName || 'Not provided');
    submissionData.append('designation', designation || 'Not provided');
    submissionData.append('message', message || 'No message provided.');
    submissionData.append('terms_accepted', 'Yes');
    submissionData.append('subject', subject);
    submissionData.append('from_name', 'MTMS Engineering Website');

    if (attachment instanceof File && attachment.size > 0) {
      submissionData.append('attachment', attachment);
    }

    try {
      await sendContactEmail(submissionData);
      setStatus({
        type: 'success',
        text: 'Your message has been sent successfully! MTMS Engineering will respond shortly.',
      });
      setValues(createInitialContactValues());
      setFieldErrors({});
      setTouchedFields({});
      form.reset();
    } catch (error) {
      setStatus({
        type: 'error',
        text: error?.message || 'Unexpected error while submitting your inquiry.',
        mailtoHref,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[940px]">
      <p
        className="text-center text-xs md:text-sm font-semibold uppercase tracking-[0.24em] text-[#70d2e3] mb-2"
        style={POPPINS_FONT}
      >
        Direct Inquiry
      </p>
      <h2
        className="text-[22px] xl:text-[26px] 2xl:text-[32px] font-bold text-white text-center mb-5"
        style={{ fontFamily: 'Daminga, sans-serif' }}
      >
        We will answer any questions
      </h2>

      <form
        noValidate
        onSubmit={handleSubmit}
        encType="multipart/form-data"
        className="relative isolate flex flex-col gap-3 overflow-hidden rounded-[24px] border border-white/20 bg-[radial-gradient(ellipse_at_100%_0%,rgba(85,182,200,0.2),transparent_44%),linear-gradient(140deg,rgba(255,255,255,0.14),rgba(11,24,40,0.76)_54%,rgba(23,66,82,0.54))] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl transition-all duration-300 hover:border-[#70d2e3]/40 sm:p-7 2xl:gap-4 2xl:p-8"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-7 top-0 h-px bg-gradient-to-r from-transparent via-white/65 to-transparent"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-20 -z-10 h-48 w-48 rounded-full bg-[#55B6C8]/20 blur-3xl"
        />
        <FormStatusBanner status={status} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 2xl:gap-4">
          <div>
            <input
              ref={(el) => {
                fieldRefs.current.full_name = el;
              }}
              required
              name="full_name"
              type="text"
              autoComplete="name"
              value={values.full_name}
              onChange={(e) => handleFieldChange('full_name', e.target.value)}
              onBlur={() => handleFieldBlur('full_name')}
              aria-label="Full Name"
              aria-invalid={Boolean(fieldErrors.full_name)}
              aria-describedby={fieldErrors.full_name ? 'contact-full-name-error' : undefined}
              placeholder="Full Name *"
              className={getInputClassName(Boolean(fieldErrors.full_name))}
              style={POPPINS_FONT}
            />
            <FieldError id="contact-full-name-error" message={fieldErrors.full_name} />
          </div>

          <div>
            <PhoneNumberField
              name="number"
              countryIso={values.phoneCountry}
              onCountryChange={handlePhoneCountryChange}
              value={values.number}
              onChange={(digits) => handleFieldChange('number', digits)}
              onBlur={() => handleFieldBlur('number')}
              hasError={Boolean(fieldErrors.number)}
              describedBy={fieldErrors.number ? 'contact-number-error' : undefined}
              placeholder="Phone Number"
              ariaLabel="Phone Number"
              inputRef={(el) => {
                fieldRefs.current.number = el;
              }}
              size="lg"
            />
            <FieldError id="contact-number-error" message={fieldErrors.number} />
          </div>

          <div>
            <input
              ref={(el) => {
                fieldRefs.current.email = el;
              }}
              required
              name="email"
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={(e) => handleFieldChange('email', e.target.value)}
              onBlur={() => handleFieldBlur('email')}
              aria-label="Email"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'contact-email-error' : undefined}
              placeholder="Email *"
              className={getInputClassName(Boolean(fieldErrors.email))}
              style={POPPINS_FONT}
            />
            <FieldError id="contact-email-error" message={fieldErrors.email} />
          </div>

          <div>
            <input
              ref={(el) => {
                fieldRefs.current.company_name = el;
              }}
              name="company_name"
              type="text"
              autoComplete="organization"
              value={values.company_name}
              onChange={(e) => handleFieldChange('company_name', e.target.value)}
              onBlur={() => handleFieldBlur('company_name')}
              aria-label="Company Name"
              aria-invalid={Boolean(fieldErrors.company_name)}
              aria-describedby={fieldErrors.company_name ? 'contact-company-error' : undefined}
              placeholder="Company Name"
              className={getInputClassName(Boolean(fieldErrors.company_name))}
              style={POPPINS_FONT}
            />
            <FieldError id="contact-company-error" message={fieldErrors.company_name} />
          </div>
        </div>

        <div>
          <input
            ref={(el) => {
              fieldRefs.current.designation = el;
            }}
            name="designation"
            type="text"
            autoComplete="organization-title"
            value={values.designation}
            onChange={(e) => handleFieldChange('designation', e.target.value)}
            onBlur={() => handleFieldBlur('designation')}
            aria-label="Designation"
            aria-invalid={Boolean(fieldErrors.designation)}
            aria-describedby={fieldErrors.designation ? 'contact-designation-error' : undefined}
            placeholder="Designation"
            className={getInputClassName(Boolean(fieldErrors.designation))}
            style={POPPINS_FONT}
          />
          <FieldError id="contact-designation-error" message={fieldErrors.designation} />
        </div>

        <div>
          <textarea
            ref={(el) => {
              fieldRefs.current.message = el;
            }}
            name="message"
            value={values.message}
            onChange={(e) => handleFieldChange('message', e.target.value)}
            onBlur={() => handleFieldBlur('message')}
            aria-label="Message"
            aria-invalid={Boolean(fieldErrors.message)}
            aria-describedby={fieldErrors.message ? 'contact-message-error' : undefined}
            placeholder="Message"
            className={`${getInputClassName(Boolean(fieldErrors.message))} min-h-28 resize-y`}
            style={POPPINS_FONT}
          />
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <FieldError id="contact-message-error" message={fieldErrors.message} />
            </div>
            {values.message.length > 0 && (
              <span
                className={`mt-1.5 text-[11px] tabular-nums ${
                  values.message.trim().length > MESSAGE_MAX_LENGTH
                    ? 'text-rose-300'
                    : 'text-white/45'
                }`}
                style={POPPINS_FONT}
              >
                {values.message.trim().length}/{MESSAGE_MAX_LENGTH}
              </span>
            )}
          </div>
        </div>

        {/* <input
          name="attachment"
          type="file"
          className="w-full rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl transition file:mr-3 file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1 file:text-white hover:border-white/25 focus:outline-none focus:ring-2 focus:ring-[#70d2e3]/20"
          style={POPPINS_FONT}
        /> */}

        <div className="pt-1">
          <div className="relative flex items-center gap-[14px]">
            <input
              ref={(el) => {
                fieldRefs.current.terms = el;
              }}
              required
              name="terms"
              type="checkbox"
              id="terms"
              checked={values.terms}
              onChange={(e) => {
                setTouchedFields((prev) => ({ ...prev, terms: true }));
                handleFieldChange('terms', e.target.checked);
              }}
              aria-invalid={Boolean(fieldErrors.terms)}
              aria-describedby={fieldErrors.terms ? 'contact-terms-error' : undefined}
              className="w-[16px] h-[16px] rounded-[6px] text-base font-medium text-white accent-[#70d2e3]"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0)', ...POPPINS_FONT }}
            />
            <label
              htmlFor="terms"
              className="text-sm font-medium text-white cursor-pointer"
              style={POPPINS_FONT}
            >
              I agree to the terms and conditions
            </label>
          </div>
          <FieldError id="contact-terms-error" message={fieldErrors.terms} />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="relative w-full sm:w-[200px] rounded-full border border-white/35 bg-[linear-gradient(120deg,rgba(85,182,200,0.4),rgba(17,66,85,0.64))] px-8 py-2.5 text-base font-semibold text-white shadow-[0_10px_28px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-[#70d2e3]/70 hover:shadow-[0_14px_32px_rgba(0,0,0,0.28),0_0_20px_rgba(85,182,200,0.16)] focus:outline-none focus:ring-2 focus:ring-[#70d2e3]/50 disabled:cursor-not-allowed disabled:opacity-50"
            style={POPPINS_FONT}
          >
            {loading ? 'Sending...' : 'Submit'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default ContactForm;
