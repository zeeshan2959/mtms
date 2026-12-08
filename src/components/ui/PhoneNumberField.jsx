import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, Check } from 'lucide-react';
import { COUNTRY_CODES, getCountryByIso, sanitizePhoneDigits } from '../../lib/countryCodes';

const ALLOWED_NAVIGATION_KEYS = new Set([
  'Backspace',
  'Delete',
  'Tab',
  'Enter',
  'Escape',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
]);

export default function PhoneNumberField({
  id,
  name,
  countryIso,
  onCountryChange,
  value,
  onChange,
  onBlur,
  hasError = false,
  describedBy,
  placeholder,
  ariaLabel = 'Phone Number',
  inputRef,
  size = 'md',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState(null);

  const containerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedCountry = useMemo(() => getCountryByIso(countryIso), [countryIso]);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRY_CODES;
    return COUNTRY_CODES.filter(
      (country) =>
        country.name.toLowerCase().includes(q) ||
        country.iso.toLowerCase().includes(q) ||
        country.dialCode.toLowerCase().includes(q)
    );
  }, [query]);

  const updateMenuPosition = useCallback(() => {
    const anchor = containerRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const menuWidth = Math.min(Math.max(rect.width, 280), window.innerWidth - 24);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 260 && spaceAbove > spaceBelow;
    const left = Math.min(
      Math.max(12, rect.left),
      Math.max(12, window.innerWidth - menuWidth - 12)
    );

    setMenuStyle({
      position: 'fixed',
      left,
      width: menuWidth,
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
      zIndex: 9999,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    updateMenuPosition();
    const rafId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    const handleOutsideClick = (event) => {
      if (
        containerRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', updateMenuPosition, true);
    window.addEventListener('resize', updateMenuPosition);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', updateMenuPosition, true);
      window.removeEventListener('resize', updateMenuPosition);
    };
  }, [isOpen, updateMenuPosition]);

  const handleToggleDropdown = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setQuery('');
      }
      return next;
    });
  };

  const handleSelectCountry = (nextIso) => {
    setIsOpen(false);
    setQuery('');
    onCountryChange(nextIso);
  };

  const handleKeyDown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (ALLOWED_NAVIGATION_KEYS.has(event.key)) {
      return;
    }
    if (!/^\d$/.test(event.key)) {
      event.preventDefault();
    }
  };

  const handleInputChange = (event) => {
    const digitsOnly = sanitizePhoneDigits(event.target.value, selectedCountry.dialCode).slice(
      0,
      selectedCountry.maxDigits
    );
    onChange(digitsOnly);
  };

  const isLarge = size === 'lg';
  const triggerPaddingClass = isLarge ? 'px-3 py-2.5 2xl:px-3.5 2xl:py-[12px]' : 'px-3 py-2.5';
  const inputPaddingClass = isLarge
    ? 'px-3.5 py-2.5 text-sm 2xl:px-4 2xl:py-[12px] 2xl:text-base'
    : 'px-3.5 py-2.5 text-sm';

  return (
    <div
      ref={containerRef}
      className={`relative flex w-full items-stretch rounded-xl border bg-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl transition focus-within:bg-white/[0.12] focus-within:ring-2 ${
        hasError
          ? 'border-rose-400/75 focus-within:border-rose-400 focus-within:ring-rose-400/25'
          : 'border-white/15 hover:border-white/25 focus-within:border-[#70d2e3]/65 focus-within:ring-[#70d2e3]/20'
      }`}
    >
      <button
        type="button"
        onClick={handleToggleDropdown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Country code ${selectedCountry.name} ${selectedCountry.dialCode}`}
        className={`flex shrink-0 items-center gap-1.5 rounded-l-xl border-r border-white/15 bg-white/[0.04] text-xs font-semibold text-white transition hover:bg-white/[0.1] focus:outline-none ${triggerPaddingClass}`}
        style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        <span className="rounded bg-[#70d2e3]/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#9ef0fa]">
          {selectedCountry.iso}
        </span>
        <span className="tabular-nums text-white/90">{selectedCountry.dialCode}</span>
        <ChevronDown
          size={13}
          className={`text-white/60 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <input
        id={id}
        ref={inputRef}
        name={name}
        type="tel"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="tel-national"
        value={value}
        onKeyDown={handleKeyDown}
        onChange={handleInputChange}
        onBlur={onBlur}
        aria-label={ariaLabel}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        placeholder={placeholder ?? selectedCountry.sample}
        className={`min-w-0 flex-1 rounded-r-xl bg-transparent font-medium text-white tabular-nums placeholder:text-white/45 focus:outline-none ${inputPaddingClass}`}
        style={{ fontFamily: 'Poppins, sans-serif' }}
      />

      {isOpen &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{ ...menuStyle, fontFamily: 'Poppins, sans-serif' }}
            className="overflow-hidden rounded-xl border border-white/20 bg-[#081523]/95 shadow-[0_24px_60px_rgba(0,0,0,0.55)] backdrop-blur-2xl"
          >
            <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
              <Search size={14} className="shrink-0 text-[#70d2e3]" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country or +code..."
                aria-label="Search country code"
                className="w-full bg-transparent text-xs text-white placeholder:text-white/45 focus:outline-none"
              />
            </div>

            <ul role="listbox" aria-label="Country dial codes" className="max-h-56 overflow-y-auto py-1">
              {filteredCountries.length === 0 ? (
                <li className="px-3 py-3 text-center text-xs text-white/50">
                  No matching countries found.
                </li>
              ) : (
                filteredCountries.map((country) => {
                  const isSelected = country.iso === selectedCountry.iso;
                  return (
                    <li key={`${country.iso}-${country.dialCode}`}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectCountry(country.iso)}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition ${
                          isSelected
                            ? 'bg-[#70d2e3]/20 text-[#9ef0fa]'
                            : 'text-white/85 hover:bg-white/[0.08]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="w-7 shrink-0 rounded bg-white/10 py-0.5 text-center text-[10px] font-bold text-white/80">
                            {country.iso}
                          </span>
                          <span className="truncate font-medium">{country.name}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 tabular-nums text-white/70">
                          <span>{country.dialCode}</span>
                          {isSelected && <Check size={12} className="text-[#70d2e3]" />}
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body
        )}
    </div>
  );
}
