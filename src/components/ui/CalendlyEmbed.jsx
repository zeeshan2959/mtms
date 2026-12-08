import { CalendarDays, Globe2 } from 'lucide-react';

const CALENDLY_WIDGET_URL =
  'https://calendly.com/mqmtms/discussion-with-mtms-engineering?background_color=0d2939&text_color=f4fbff&primary_color=70d2e3&hide_event_type_details=1&hide_landing_page_details=1&hide_gdpr_banner=1';

export default function CalendlyEmbed({ className = '', style = {} }) {
  return (
    <div
      className={`calendly-outer-card group relative mx-auto w-full max-w-[940px] overflow-hidden rounded-[24px] border border-white/20 bg-[radial-gradient(ellipse_at_100%_0%,rgba(85,182,200,0.22),transparent_48%),radial-gradient(ellipse_at_0%_100%,rgba(35,118,140,0.18),transparent_50%),linear-gradient(135deg,rgba(255,255,255,0.14),rgba(8,18,32,0.72)_48%,rgba(20,68,87,0.52))] shadow-[0_24px_70px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-2xl transition-all duration-500 hover:border-[#70d2e3]/45 ${className}`}
      style={style}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 z-20 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-28 z-0 h-80 w-80 rounded-full bg-cyan-300/10 blur-[90px] transition-opacity duration-500 group-hover:opacity-80"
      />
      <div className="relative z-10 grid grid-cols-1 divide-y divide-white/10 lg:grid-cols-[320px_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
        <aside className="flex flex-col justify-between gap-8 p-6 sm:p-8 lg:min-h-[700px]">
          <div>
            <img
              src="/Logo.svg"
              alt="MTMS Engineering"
              className="mb-10 h-8 w-auto max-w-[180px] object-contain"
            />
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#70d2e3]">
              Schedule a discussion
            </p>
            <h2 className="mb-4 font-daminga text-2xl font-bold leading-tight text-white sm:text-[28px]">
              Meet with our engineering team
            </h2>
            <p className="max-w-sm text-sm leading-6 text-white/65">
              Choose a time that works for you. We look forward to learning about your project and how we can help.
            </p>
          </div>

          <div className="space-y-4 border-t border-white/10 pt-5">
            <div className="flex items-center gap-3 text-sm text-white/75">
              <CalendarDays size={17} className="shrink-0 text-[#70d2e3]" />
              <span>Select an available date and time</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-white/75">
              <Globe2 size={17} className="shrink-0 text-[#70d2e3]" />
              <span>Times are shown in your local time zone</span>
            </div>
          </div>
        </aside>

        <div className="min-w-0 bg-[#07101c]/35">
          <iframe
            title="Schedule a discussion with MTMS Engineering"
            src={CALENDLY_WIDGET_URL}
            className="block h-[700px] w-full min-w-[320px] border-0"
            loading="lazy"
          />
        </div>
      </div>
    </div>
  );
}
