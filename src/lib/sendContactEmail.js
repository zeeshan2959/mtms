export const CONTACT_RECIPIENT_EMAIL = 'sales@mtmsengineering.com';
export const WEB3FORMS_ACCESS_KEY = '74627120-5513-4bbc-b048-51d498e41ee6';
export const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';

function buildSanitizedFormData(inputFormData) {
  const payload = new FormData();

  for (const [key, value] of inputFormData.entries()) {
    if (value instanceof File) {
      if (value.size > 0) {
        payload.append(key, value);
      }
      continue;
    }
    payload.append(key, value);
  }

  if (!payload.has('access_key')) {
    payload.append('access_key', WEB3FORMS_ACCESS_KEY);
  }

  return payload;
}

function buildContactError({ message, code, status = null, details = '' }) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  error.details = details;
  return error;
}

/**
 * Build a prefilled mailto URL as a fallback if the submission request
 * cannot complete due to offline state or browser extensions.
 */
export function buildMailtoHref(subject, fields) {
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')
    .map(([label, value]) => `${label}: ${value}`);

  const params = new URLSearchParams({
    subject,
    body: lines.join('\n'),
  });

  return `mailto:${CONTACT_RECIPIENT_EMAIL}?${params.toString().replace(/\+/g, '%20')}`;
}

/**
 * Submit a contact inquiry or meeting booking payload to Web3Forms API.
 * Strips zero-byte File placeholders and passes FormData without manual
 * Content-Type headers so browser multipart boundaries work cleanly.
 */
export async function sendContactEmail(inputFormData) {
  const payload = buildSanitizedFormData(inputFormData);

  let response;
  try {
    response = await fetch(WEB3FORMS_ENDPOINT, {
      method: 'POST',
      body: payload,
    });
  } catch (networkError) {
    const reason = networkError?.message ? ` (${networkError.message})` : '';
    throw buildContactError({
      code: 'NETWORK_ERROR',
      message: `Could not reach Web3Forms (${WEB3FORMS_ENDPOINT})${reason}. Check your internet connection or browser extensions, or use the direct email link below.`,
      details: networkError?.message || '',
    });
  }

  const rawText = await response.text().catch(() => '');
  let data = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }
  }

  const succeeded = response.ok && (data?.success === true || data?.success === 'true');
  if (succeeded) {
    return data;
  }

  const serverMessage =
    data?.message ||
    data?.error ||
    (Array.isArray(data?.errors) ? data.errors.join(', ') : '') ||
    rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);

  const statusPart = `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`;
  throw buildContactError({
    code: 'SUBMISSION_FAILED',
    status: response.status,
    message: serverMessage
      ? `Submission failed (${statusPart}): ${serverMessage}`
      : `Submission failed (${statusPart}) with no details returned.`,
    details: rawText.slice(0, 200),
  });
}
