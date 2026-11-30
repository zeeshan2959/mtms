import React from 'react';
import { CONTACT_RECIPIENT_EMAIL } from '../../lib/sendContactEmail';

export default function FormStatusBanner({ status }) {
  if (!status?.text) return null;

  const isSuccess = status.type === 'success';
  const toneClass = isSuccess
    ? 'border-[#70d2e3]/45 bg-[#55B6C8]/15 text-[#9ef0fa]'
    : 'border-red-400/45 bg-red-500/15 text-red-200';

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      className={`mt-1 rounded-xl border px-4 py-3 text-xs sm:text-sm space-y-2 ${toneClass}`}
      style={{ fontFamily: 'Poppins, sans-serif' }}
    >
      <p className="leading-relaxed">{status.text}</p>
      {!isSuccess && status.mailtoHref && (
        <a
          href={status.mailtoHref}
          className="inline-block font-semibold underline underline-offset-2 hover:text-white transition"
        >
          Send directly to {CONTACT_RECIPIENT_EMAIL} via your email app →
        </a>
      )}
    </div>
  );
}
