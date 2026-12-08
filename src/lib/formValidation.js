import { getCountryByIso } from './countryCodes';

const NAME_PATTERN = /^[\p{L}][\p{L}\s.'-]*$/u;
const EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
const EMAIL_TLD_PATTERN = /\.[a-zA-Z]{2,}$/;
const DIGITS_ONLY_PATTERN = /^\d+$/;

export const NOTES_MAX_LENGTH = 1000;
export const MESSAGE_MAX_LENGTH = 2000;
export const SHORT_FIELD_MAX_LENGTH = 120;

/**
 * Validate a required person name (supports international Unicode letters).
 */
export function validateName(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return 'Please enter your full name.';
  }
  if (trimmed.length < 2) {
    return 'Name must be at least 2 characters.';
  }
  if (trimmed.length > 80) {
    return 'Name must be 80 characters or fewer.';
  }
  if (!NAME_PATTERN.test(trimmed)) {
    return 'Please enter a valid name using letters only.';
  }
  const letterCount = (trimmed.match(/\p{L}/gu) || []).length;
  if (letterCount < 2) {
    return 'Name must contain at least 2 letters.';
  }
  return '';
}

/**
 * Validate a required email address with strict domain and TLD checks.
 */
export function validateEmail(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return 'Please enter your email address.';
  }
  if (trimmed.length > 254) {
    return 'Email address is too long.';
  }
  if (/\s/.test(trimmed) || trimmed.includes('..') || !EMAIL_PATTERN.test(trimmed) || !EMAIL_TLD_PATTERN.test(trimmed)) {
    return 'Please enter a valid email address (e.g. name@company.com).';
  }
  return '';
}

/**
 * Validate a numeric-only phone number against country digit-length rules.
 */
export function validatePhone(value, { required = false, countryIso } = {}) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return required ? 'Please enter your phone number.' : '';
  }
  if (!DIGITS_ONLY_PATTERN.test(trimmed)) {
    return 'Phone number must contain digits only (letters and symbols are not allowed).';
  }
  if (/^0+$/.test(trimmed)) {
    return 'Please enter a valid phone number.';
  }

  if (countryIso) {
    const country = getCountryByIso(countryIso);
    if (trimmed.length < country.minDigits || trimmed.length > country.maxDigits) {
      const expected =
        country.minDigits === country.maxDigits
          ? `${country.minDigits} digits`
          : `${country.minDigits}–${country.maxDigits} digits`;
      return `Please enter a valid ${country.name} phone number (${expected}).`;
    }
    return '';
  }

  if (trimmed.length < 7 || trimmed.length > 15) {
    return 'Please enter a valid phone number (7 to 15 digits).';
  }
  return '';
}

/**
 * Validate an optional text field with bounded length when non-empty.
 */
export function validateOptionalText(value, { label = 'Text', minLength = 0, maxLength = 1000 } = {}) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return '';
  }
  if (minLength > 0 && trimmed.length < minLength) {
    return `${label} must be at least ${minLength} characters if provided.`;
  }
  if (trimmed.length > maxLength) {
    return `${label} must be ${maxLength} characters or fewer.`;
  }
  return '';
}

/**
 * Validate a single field of the CalendlyEmbed "Enter Details" form.
 */
export function validateSchedulerField(field, value, context = {}) {
  switch (field) {
    case 'name':
      return validateName(value);
    case 'email':
      return validateEmail(value);
    case 'phone':
      return validatePhone(value, { required: false, countryIso: context.phoneCountry });
    case 'notes':
      return validateOptionalText(value, {
        label: 'Meeting notes',
        maxLength: NOTES_MAX_LENGTH,
      });
    default:
      return '';
  }
}

/**
 * Validate all fields of the CalendlyEmbed "Enter Details" form.
 */
export function validateSchedulerDetails(formData) {
  const errors = {
    name: validateSchedulerField('name', formData.name, formData),
    email: validateSchedulerField('email', formData.email, formData),
    phone: validateSchedulerField('phone', formData.phone, formData),
    notes: validateSchedulerField('notes', formData.notes, formData),
  };

  const isValid = !Object.values(errors).some(Boolean);
  return { isValid, errors };
}

/**
 * Validate a single field of the ContactForm direct inquiry form.
 */
export function validateContactField(field, value, context = {}) {
  switch (field) {
    case 'full_name':
      return validateName(value);
    case 'number':
      return validatePhone(value, { required: false, countryIso: context.phoneCountry });
    case 'email':
      return validateEmail(value);
    case 'company_name':
      return validateOptionalText(value, {
        label: 'Company name',
        maxLength: SHORT_FIELD_MAX_LENGTH,
      });
    case 'designation':
      return validateOptionalText(value, {
        label: 'Designation',
        maxLength: SHORT_FIELD_MAX_LENGTH,
      });
    case 'message':
      return validateOptionalText(value, {
        label: 'Message',
        maxLength: MESSAGE_MAX_LENGTH,
      });
    case 'terms':
      return value ? '' : 'Please agree to the terms and conditions.';
    default:
      return '';
  }
}

/**
 * Validate all fields of the ContactForm direct inquiry form.
 */
export function validateContactInquiry(formData) {
  const errors = {
    full_name: validateContactField('full_name', formData.full_name, formData),
    number: validateContactField('number', formData.number, formData),
    email: validateContactField('email', formData.email, formData),
    company_name: validateContactField('company_name', formData.company_name, formData),
    designation: validateContactField('designation', formData.designation, formData),
    message: validateContactField('message', formData.message, formData),
    terms: validateContactField('terms', formData.terms, formData),
  };

  const isValid = !Object.values(errors).some(Boolean);
  return { isValid, errors };
}
