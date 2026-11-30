import React, { useState } from 'react';
import { sendContactEmail, buildMailtoHref } from '../../lib/sendContactEmail';
import FormStatusBanner from './FormStatusBanner';

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB FormSubmit limit

const INPUT_CLASS =
  'w-full rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl transition placeholder:text-white/55 hover:border-white/25 focus:border-[#70d2e3]/65 focus:bg-white/[0.12] focus:outline-none focus:ring-2 focus:ring-[#70d2e3]/20 2xl:px-[23px] 2xl:py-[12px] 2xl:text-base';

const POPPINS_FONT = { fontFamily: 'Poppins, sans-serif' };

function ContactForm() {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);

    const form = e.target;
    const rawData = new FormData(form);
    const fullName = rawData.get('full_name')?.toString().trim() || '';
    const number = rawData.get('number')?.toString().trim() || '';
    const email = rawData.get('email')?.toString().trim() || '';
    const companyName = rawData.get('company_name')?.toString().trim() || '';
    const designation = rawData.get('designation')?.toString().trim() || '';
    const message = rawData.get('message')?.toString().trim() || '';
    const termsAccepted = rawData.get('terms') === 'on';
    const attachment = rawData.get('attachment');

    if (!fullName || !email) {
      setStatus({ type: 'error', text: 'Please enter your full name and email address.' });
      setLoading(false);
      return;
    }

    if (!termsAccepted) {
      setStatus({ type: 'error', text: 'Please agree to the terms and conditions.' });
      setLoading(false);
      return;
    }

    if (attachment instanceof File && attachment.size > MAX_ATTACHMENT_BYTES) {
      setStatus({ type: 'error', text: 'Attachment size must be 10 MB or smaller.' });
      setLoading(false);
      return;
    }

    const subject = `New Contact Inquiry from ${fullName} — MTMS Engineering`;
    const mailtoHref = buildMailtoHref(subject, {
      Name: fullName,
      Phone: number || 'Not provided',
      Email: email,
      Company: companyName || 'Not provided',
      Designation: designation || 'Not provided',
      Message: message || 'No message provided.',
    });

    const submissionData = new FormData();
    submissionData.append('name', fullName);
    submissionData.append('phone', number || 'Not provided');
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
          <input
            required
            name="full_name"
            type="text"
            placeholder="Full Name *"
            className={INPUT_CLASS}
            style={POPPINS_FONT}
          />
          <input
            name="number"
            type="text"
            placeholder="Phone Number"
            className={INPUT_CLASS}
            style={POPPINS_FONT}
          />
          <input
            required
            name="email"
            type="email"
            placeholder="Email *"
            className={INPUT_CLASS}
            style={POPPINS_FONT}
          />
          <input
            name="company_name"
            type="text"
            placeholder="Company Name"
            className={INPUT_CLASS}
            style={POPPINS_FONT}
          />
        </div>

        <input
          name="designation"
          type="text"
          placeholder="Designation"
          className={INPUT_CLASS}
          style={POPPINS_FONT}
        />

        <textarea
          name="message"
          placeholder="Message"
          className={`${INPUT_CLASS} min-h-28 resize-y`}
          style={POPPINS_FONT}
        />

        {/* <input
          name="attachment"
          type="file"
          className="w-full rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl transition file:mr-3 file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1 file:text-white hover:border-white/25 focus:outline-none focus:ring-2 focus:ring-[#70d2e3]/20"
          style={POPPINS_FONT}
        /> */}

        <div className="relative flex items-center gap-[14px] pt-1">
          <input
            required
            name="terms"
            type="checkbox"
            id="terms"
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
