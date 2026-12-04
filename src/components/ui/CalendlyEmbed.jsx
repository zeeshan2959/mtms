import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CalendarDays, Globe2 } from 'lucide-react';

const CALENDLY_URL = 'https://calendly.com/mqmtms';
const CALENDLY_WIDGET_URL =
  `${CALENDLY_URL}?background_color=07101c&text_color=f4fbff&primary_color=70d2e3`;
const CALENDLY_SCRIPT_URL = 'https://assets.calendly.com/assets/external/widget.js';
const CALENDLY_STYLESHEET_URL = 'https://assets.calendly.com/assets/external/widget.css';

export default function CalendlyEmbed({ className = '', style = {} }) {
  const widgetRef = useRef(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const widgetElement = widgetRef.current;

    const initializeWidget = () => {
      if (!isMounted || !widgetElement) return;
      if (!window.Calendly?.initInlineWidget) {
        setLoadError(true);
        return;
      }

      window.Calendly.initInlineWidget({
        url: CALENDLY_WIDGET_URL,
        parentElement: widgetElement,
      });
    };

    const handleScriptError = () => {
      if (isMounted) setLoadError(true);
    };

    if (!document.querySelector(`link[href="${CALENDLY_STYLESHEET_URL}"]`)) {
      const stylesheet = document.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = CALENDLY_STYLESHEET_URL;
      document.head.appendChild(stylesheet);
    }

    if (window.Calendly?.initInlineWidget) {
      initializeWidget();
    } else {
      let script = document.querySelector(`script[src="${CALENDLY_SCRIPT_URL}"]`);
      if (!script) {
        script = document.createElement('script');
        script.src = CALENDLY_SCRIPT_URL;
        script.async = true;
      }

      script.addEventListener('load', initializeWidget, { once: true });
      script.addEventListener('error', handleScriptError, { once: true });

      if (!script.parentElement) document.body.appendChild(script);
    }

    return () => {
      isMounted = false;
    };
  }, []);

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
          {!loadError ? (
            <div
              ref={widgetRef}
              className="calendly-inline-widget relative z-10 w-full"
            />
          ) : (
            <div className="flex min-h-[700px] flex-col items-center justify-center px-6 text-center">
              <p className="mb-2 text-lg font-semibold text-white">Calendar unavailable</p>
              <p className="mb-6 max-w-sm text-sm leading-6 text-white/65">
                The booking calendar couldn't load. You can still choose a time directly on Calendly.
              </p>
              <a
                href={CALENDLY_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#70d2e3]/50 bg-[#70d2e3]/10 px-5 py-2.5 text-sm font-semibold text-[#a6f2fa] transition hover:bg-[#70d2e3]/20"
              >
                Open Calendly
                <ArrowUpRight size={16} />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
