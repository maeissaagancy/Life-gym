import React, { useState, useRef, useEffect } from 'react';
import {
  Shield,
  Award,
  Zap,
  Target,
  CheckCircle2,
  Dumbbell,
  ChevronDown,
  Check,
  Plus,
  Minus,
} from 'lucide-react';
import { useLifeGym } from '../context/LifeGymContext.tsx';

export const LifeGymLogo: React.FC<{
  className?: string;
  compact?: boolean;
  variant?: 'admin' | 'public';
  customLogoUrl?: string;
  brandNameText?: string;
  showBrandName?: boolean;
  publicLogoScaleOverride?: number;
}> = ({
  className = '',
  compact = false,
  variant = 'admin',
  customLogoUrl,
  brandNameText,
  showBrandName,
  publicLogoScaleOverride,
}) => {
  const { state } = useLifeGym();
  const cms = state?.cmsContent;

  const effectiveLogoUrl =
    customLogoUrl !== undefined ? customLogoUrl : cms?.customLogoUrl || '';
  const effectiveBrandName =
    brandNameText !== undefined
      ? brandNameText
      : cms?.brandNameText ?? 'LIFE GYM | لايف جيم';
  const effectiveShowBrandName =
    showBrandName !== undefined ? showBrandName : cms?.showBrandName ?? true;

  const isPublicWebsite = variant === 'public';
  const rawScale =
    publicLogoScaleOverride !== undefined
      ? publicLogoScaleOverride
      : cms?.publicLogoScale ?? 46;
  const frameSizePx = isPublicWebsite ? Math.min(160, Math.max(32, Number(rawScale) || 46)) : 44;
  // Gap reduced to 20% of previous 35% gap (35% * 0.20 = 7% total gap -> 93% inner logo size)
  const innerLogoSizePx = Math.round(frameSizePx * 0.93);

  return (
    <div className={`inline-flex items-center gap-2 sm:gap-3 select-none ${className}`}>
      {/* Permanent Logo Frame — Circular & scalable on Public Website ONLY; fixed rounded-2xl w-11 h-11 in Admin/Portal */}
      <div
        style={
          isPublicWebsite
            ? { width: `${frameSizePx}px`, height: `${frameSizePx}px` }
            : undefined
        }
        className={`relative flex items-center justify-center bg-[#18261C] border border-[#39A751]/60 shrink-0 overflow-hidden transition-all ${
          isPublicWebsite ? 'rounded-full' : 'w-11 h-11 rounded-2xl'
        }`}
      >
        {effectiveLogoUrl ? (
          <img
            src={effectiveLogoUrl}
            alt={effectiveBrandName || 'LIFE GYM'}
            style={
              isPublicWebsite
                ? { width: `${innerLogoSizePx}px`, height: `${innerLogoSizePx}px` }
                : { width: '93%', height: '93%' }
            }
            className={`object-contain transition-all ${isPublicWebsite ? 'rounded-full' : 'rounded-xl'}`}
          />
        ) : (
          <svg
            viewBox="0 0 48 48"
            style={
              isPublicWebsite
                ? { width: `${innerLogoSizePx}px`, height: `${innerLogoSizePx}px` }
                : undefined
            }
            className={
              isPublicWebsite
                ? 'text-[#39A751] transition-all'
                : 'w-8 h-8 sm:w-9 sm:h-9 text-[#39A751]'
            }
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Official geometric dumbbell + shield crest */}
            <path
              d="M24 4L40 10V23C40 33.5 33.1 41.8 24 44C14.9 41.8 8 33.5 8 23V10L24 4Z"
              stroke="currentColor"
              strokeWidth="2.5"
              fill="rgba(57, 167, 81, 0.12)"
            />
            <path
              d="M15 24H33M18 19V29M30 19V29M13 21V27M35 21V27"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <circle cx="24" cy="13" r="2" fill="#39A751" />
          </svg>
        )}
      </div>
      {!compact && effectiveShowBrandName && effectiveBrandName.trim().length > 0 && (
        <div className="flex flex-col leading-none">
          {effectiveBrandName === 'LIFE GYM | لايف جيم' ? (
            <span className="text-sm sm:text-lg font-black tracking-tight text-white whitespace-nowrap">
              LIFE <span className="text-[#39A751]">GYM</span> | لايف جيم
            </span>
          ) : (
            <span className="text-sm sm:text-lg font-black tracking-tight text-white whitespace-nowrap">
              {effectiveBrandName}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Distinctive Price Display Before & After Discount for Admin Dashboard Cards
 * (عرض سعر الاشتراك بطريقة مميزة قبل وبعد الخصم في جميع بطاقات لوحة التحكم)
 */
export const SubscriptionPriceBadge: React.FC<{
  currentPrice: number;
  previousPrice?: number;
  variant?: 'inline' | 'box';
  className?: string;
}> = ({ currentPrice, previousPrice, variant = 'inline', className = '' }) => {
  // Derive fallback previous price if not explicitly passed or <= currentPrice
  const fallbackPrev =
    currentPrice === 399
      ? 900
      : currentPrice === 450
      ? 900
      : currentPrice === 599
      ? 1500
      : currentPrice === 999
      ? 2400
      : currentPrice === 299
      ? 450
      : Math.round(currentPrice * 1.4);

  const effectivePrev =
    previousPrice && previousPrice > currentPrice ? previousPrice : fallbackPrev;

  if (variant === 'box') {
    return (
      <div
        dir="rtl"
        className={`inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0A0D0B] border border-[#39A751]/60 tabular-nums ${className}`}
      >
        <div className="flex items-center gap-1 pl-2 border-l border-[#334238]">
          <span className="text-[10px] font-bold text-[#A6B5AA]">قبل الخصم:</span>
          <span className="text-xs font-bold text-[#A6B5AA] line-through decoration-red-400/80 whitespace-nowrap">
            {effectivePrev} ر.س
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[10px] font-extrabold text-white">بعد الخصم:</span>
          <span className="text-xs sm:text-sm font-black text-[#39A751] whitespace-nowrap">
            {currentPrice} ر.س
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#18261C] border border-[#39A751]/60 tabular-nums shrink-0 ${className}`}
    >
      <span
        title="السعر قبل الخصم"
        className="text-[10px] font-bold text-[#A6B5AA] line-through decoration-red-400 whitespace-nowrap"
      >
        {effectivePrev} ر.س
      </span>
      <span className="w-px h-3 bg-[#334238] shrink-0" />
      <span
        title="السعر بعد الخصم"
        className="text-xs font-black text-[#39A751] whitespace-nowrap"
      >
        {currentPrice} ر.س
      </span>
    </div>
  );
};

/**
 * Distinctive Non-Overflowing Offer Period Box inside Subscription Cards
 * (عرض فترة العرض بطريقة مميزة داخل إطار البطاقة دون خروج التاريخ خارج الإطار)
 */
export const OfferPeriodBadge: React.FC<{
  mode?: 'range' | 'until_date' | 'limited_time' | 'hidden';
  startsAt?: string;
  endsAt?: string;
  compact?: boolean;
  className?: string;
}> = ({
  mode = 'range',
  startsAt = '2026-01-01',
  endsAt = '2026-12-31',
  compact = false,
  className = '',
}) => {
  if (mode === 'hidden') return null;

  return (
    <div
      dir="rtl"
      className={`w-full max-w-full overflow-hidden rounded-2xl bg-gradient-to-b from-[#18261C] to-[#0A0D0B] border border-[#39A751]/70 ${
        compact ? 'p-2.5' : 'p-3'
      } ${className}`}
    >
      {mode === 'range' && (
        <div className="flex flex-col gap-1.5 w-full">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#39A751] shrink-0" />
              <span className="text-[11px] font-black text-[#39A751]">
                فترة العرض المعتمدة
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-[#39A751]/15 border border-[#39A751]/40 text-[10px] font-extrabold text-[#39A751]">
              ساري الآن
            </span>
          </div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 pt-1 border-t border-[#334238]/80 text-[11px] tabular-nums">
            <div className="px-2 py-1 rounded-lg bg-[#0A0D0B] border border-[#334238] text-center">
              <span className="block text-[9px] text-[#A6B5AA] font-bold leading-none mb-0.5">
                من تاريخ
              </span>
              <span dir="ltr" className="font-black text-white text-[11px] block truncate">
                {startsAt || '2026-01-01'}
              </span>
            </div>
            <span className="text-[10px] font-extrabold text-[#39A751] px-0.5">إلى</span>
            <div className="px-2 py-1 rounded-lg bg-[#0A0D0B] border border-[#334238] text-center">
              <span className="block text-[9px] text-[#A6B5AA] font-bold leading-none mb-0.5">
                حتى تاريخ
              </span>
              <span dir="ltr" className="font-black text-[#39A751] text-[11px] block truncate">
                {endsAt || '2026-12-31'}
              </span>
            </div>
          </div>
        </div>
      )}

      {mode === 'until_date' && (
        <div className="flex flex-wrap items-center justify-between gap-2 w-full tabular-nums">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#39A751] shrink-0" />
            <span className="text-xs font-extrabold text-[#39A751]">العرض صالح حتى :</span>
          </div>
          <span
            dir="ltr"
            className="px-2.5 py-1 rounded-lg bg-[#0A0D0B] border border-[#334238] font-black text-white text-xs"
          >
            {endsAt || '2026-12-31'}
          </span>
        </div>
      )}

      {mode === 'limited_time' && (
        <div className="flex items-center justify-center gap-2 w-full py-0.5">
          <span className="w-2 h-2 rounded-full bg-[#39A751] shrink-0" />
          <span className="font-black text-[#39A751] text-xs text-center">
            العرض لفترة محدودة
          </span>
        </div>
      )}
    </div>
  );
};

/**
 * Official Social Media Icons Bar (فيس بوك - انستجرام - تيك توك - سناب شات - ثريدز - واتساب)
 * Reads live links from state.cmsContent.socialLinks or custom override prop.
 */
export const SocialMediaIconsBar: React.FC<{
  linksOverride?: {
    facebook?: string;
    instagram?: string;
    tiktok?: string;
    snapchat?: string;
    threads?: string;
    whatsapp?: string;
  };
  showLabels?: boolean;
  className?: string;
}> = ({ linksOverride, showLabels = false, className = '' }) => {
  const { state } = useLifeGym();
  const cms = state?.cmsContent;
  const social = linksOverride ||
    cms?.socialLinks || {
      facebook: 'https://facebook.com/lifegym.sa',
      instagram: 'https://instagram.com/lifegym.sa',
      tiktok: 'https://tiktok.com/@lifegym.sa',
      snapchat: 'https://snapchat.com/add/lifegym.sa',
      threads: 'https://threads.net/@lifegym.sa',
      whatsapp: `https://wa.me/${(cms?.whatsappE164 || '+966554155728').replace('+', '')}`,
    };

  const platforms = [
    {
      key: 'facebook',
      label: 'فيس بوك',
      href: social.facebook || 'https://facebook.com',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M13.5 21v-7.5h2.5l.38-3h-2.88V8.63c0-.87.24-1.46 1.49-1.46H16.5V4.5c-.28-.04-1.23-.12-2.34-.12-2.32 0-3.91 1.41-3.91 4.01v2.11H7.75v3h2.5V21h3.25Z" />
        </svg>
      ),
    },
    {
      key: 'instagram',
      label: 'انستجرام',
      href: social.instagram || 'https://instagram.com',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6Zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
        </svg>
      ),
    },
    {
      key: 'tiktok',
      label: 'تيك توك',
      href: social.tiktok || 'https://tiktok.com',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" />
        </svg>
      ),
    },
    {
      key: 'snapchat',
      label: 'سناب شات',
      href: social.snapchat || 'https://snapchat.com',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12 3c-2.9 0-5.2 2.25-5.2 5.2v2.32c-.35.17-.78.24-1.18.24-.42 0-.82.19-.82.65 0 .48.55.77 1.15.95.15.05.29.1.4.18.14.11.12.31.04.58-.48 1.56-1.69 2.77-3.22 3.24-.34.11-.57.33-.57.66 0 .45.54.72 1.28.85.72.13 1.24.47 1.57 1.04.26.44.62.66 1.15.66.62 0 1.25-.26 2.05-.26.74 0 1.46.69 3.35.69 1.88 0 2.61-.69 3.35-.69.8 0 1.43.26 2.05.26.53 0 .89-.22 1.15-.66.33-.57.85-.91 1.57-1.04.74-.13 1.28-.4 1.28-.85 0-.33-.23-.55-.57-.66-1.53-.47-2.74-1.68-3.22-3.24-.08-.27-.1-.47.04-.58.11-.08.25-.13.4-.18.6-.18 1.15-.47 1.15-.95 0-.46-.4-.65-.82-.65-.4 0-.83-.07-1.18-.24V8.2C17.2 5.25 14.9 3 12 3Z" />
        </svg>
      ),
    },
    {
      key: 'threads',
      label: 'ثريدز',
      href: social.threads || 'https://threads.net',
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12.18 2C6.9 2 3 5.79 3 12c0 6.19 3.9 10 9.18 10 3.59 0 6.14-1.58 7.36-3.22l-1.66-1.26c-.97 1.3-2.97 2.48-5.7 2.48-4.12 0-7.08-2.98-7.08-8s2.96-8 7.08-8c3.97 0 6.67 2.65 6.82 6.87-.06 2.47-1.16 3.94-2.55 3.94-.92 0-1.55-.64-1.55-1.67v-2.8c0-2.52-1.85-4.24-4.46-4.24-2.66 0-4.64 1.88-4.64 4.55 0 2.64 1.9 4.49 4.46 4.49 1.37 0 2.5-.56 3.16-1.52.45 1 1.4 1.58 2.69 1.58 2.55 0 4.49-2.29 4.59-6.06C20.9 5.58 17.34 2 12.18 2Zm-1.62 11.15c-1.45 0-2.56-1.03-2.56-2.5 0-1.48 1.11-2.55 2.56-2.55 1.48 0 2.48.98 2.48 2.5v.33c-.16 1.32-1.16 2.22-2.48 2.22Z" />
        </svg>
      ),
    },
    {
      key: 'whatsapp',
      label: 'واتساب',
      href:
        social.whatsapp ||
        `https://wa.me/${(cms?.whatsappE164 || '+966554155728').replace('+', '')}`,
      svg: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.82 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36.19 0 .38.01.55.01.18 0 .42-.07.65.49.24.58.82 2 .89 2.14.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.58.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.29 2.33 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
        </svg>
      ),
    },
  ];

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {platforms.map((item) => (
        <a
          key={item.key}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          title={item.label}
          className={`rounded-xl bg-[#18261C] hover:bg-[#39A751] text-[#39A751] hover:text-[#0A0D0B] border border-[#39A751]/60 hover:border-[#39A751] transition-all flex items-center justify-center gap-2 ${
            showLabels ? 'px-3 py-2 text-xs font-extrabold' : 'w-10 h-10'
          }`}
        >
          {item.svg}
          {showLabels && <span>{item.label}</span>}
        </a>
      ))}
    </div>
  );
};

export interface LifeGymSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

/**
 * Custom Themed Dropdown Menu strictly adhering to LIFE GYM visual identity:
 * Primary Green: #39A751, Dark Green: #18261C, Card: #1B251E, Secondary: #202A23, Border: #334238
 */
export const LifeGymSelect: React.FC<{
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: LifeGymSelectOption[];
  className?: string;
}> = ({ id, ariaLabel, value, onChange, options, className = '' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full px-3.5 py-2.5 rounded-xl bg-[#18261C] hover:bg-[#202A23] border transition-all text-right flex items-center justify-between gap-2.5 text-xs sm:text-sm font-bold text-white ${
          open
            ? 'border-[#39A751] shadow-[0_0_0_2px_rgba(57,167,81,0.22)]'
            : 'border-[#334238] hover:border-[#39A751]/70'
        }`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : value}</span>
        <ChevronDown
          className={`w-4 h-4 text-[#39A751] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute z-50 mt-1.5 w-full min-w-[210px] right-0 rounded-2xl bg-[#1B251E] border border-[#39A751]/60 shadow-[0_16px_40px_rgba(0,0,0,0.85)] p-1.5 max-h-64 overflow-y-auto space-y-1"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 rounded-xl text-right text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? 'bg-[#39A751] text-[#0A0D0B] font-extrabold'
                    : 'bg-transparent text-white hover:bg-[#202A23] hover:text-[#39A751]'
                }`}
              >
                <div className="truncate">
                  <div>{opt.label}</div>
                  {opt.sublabel && (
                    <div
                      className={`text-[10px] mt-0.5 ${
                        isSelected ? 'text-[#0A0D0B]/80' : 'text-[#A6B5AA]'
                      }`}
                    >
                      {opt.sublabel}
                    </div>
                  )}
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * Custom Increment / Decrement Number Stepper with + / - buttons and centered number
 * (تصميم موحد لأزرار الزيادة والنقصان والرقم بالمنتصف)
 */
export const LifeGymNumberStepper: React.FC<{
  value: number;
  onChange: (nextValue: number) => void;
  min?: number;
  max?: number;
  step?: number;
  ariaLabel?: string;
  accentText?: boolean;
  className?: string;
}> = ({
  value,
  onChange,
  min = 0,
  max = 999999,
  step = 1,
  ariaLabel,
  accentText = false,
  className = '',
}) => {
  const clamp = (val: number) => Math.min(max, Math.max(min, val));

  const handleIncrement = () => {
    onChange(clamp(Number(value || 0) + step));
  };

  const handleDecrement = () => {
    onChange(clamp(Number(value || 0) - step));
  };

  return (
    <div
      className={`flex items-center justify-between rounded-xl bg-[#0A0D0B] border border-[#334238] focus-within:border-[#39A751] p-1 gap-1 transition-colors ${className}`}
    >
      <button
        type="button"
        aria-label={ariaLabel ? `زيادة ${ariaLabel}` : 'زيادة القيمة'}
        onClick={handleIncrement}
        disabled={value >= max}
        className="w-8 h-8 rounded-lg bg-[#18261C] hover:bg-[#39A751] text-[#39A751] hover:text-[#0A0D0B] disabled:opacity-40 border border-[#39A751]/40 flex items-center justify-center transition-colors shrink-0 font-black"
      >
        <Plus className="w-4 h-4 stroke-[2.5]" />
      </button>

      <input
        type="number"
        aria-label={ariaLabel}
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (!Number.isNaN(parsed)) {
            onChange(clamp(parsed));
          }
        }}
        className={`flex-1 min-w-[3.25rem] w-full bg-transparent text-center font-black tabular-nums text-xs sm:text-sm focus:outline-none px-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
          accentText ? 'text-[#39A751]' : 'text-white'
        }`}
      />

      <button
        type="button"
        aria-label={ariaLabel ? `إنقاص ${ariaLabel}` : 'إنقاص القيمة'}
        onClick={handleDecrement}
        disabled={value <= min}
        className="w-8 h-8 rounded-lg bg-[#202A23] hover:bg-[#39A751] text-white hover:text-[#0A0D0B] disabled:opacity-40 border border-[#334238] flex items-center justify-center transition-colors shrink-0 font-black"
      >
        <Minus className="w-4 h-4 stroke-[2.5]" />
      </button>
    </div>
  );
};

/**
 * Unified Subscription Bar (شريط موحد لعدد الأيام ومدة الاشتراك والأيام المتبقية)
 */
export const UnifiedSubscriptionTimelineBar: React.FC<{
  startDate: string;
  endDate: string;
  baseEndDate?: string;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
  completionPercentage: number;
  durationMonthsLabel?: string;
  extendedOrBonusDays?: number;
}> = ({
  startDate,
  endDate,
  totalDays,
  usedDays,
  remainingDays,
  completionPercentage,
  durationMonthsLabel,
}) => {
  const safeTotal = Math.max(1, totalDays);
  const usedPct = Math.min(100, Math.max(0, Math.round((usedDays / safeTotal) * 100)));
  const remainingPct = Math.max(0, 100 - usedPct);

  return (
    <div className="p-4 rounded-2xl bg-[#18261C] border border-[#334238] space-y-2.5">
      {/* Top Row: Start Date | Total Duration | End Date (Shown ONCE) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <div className="text-[#A6B5AA]">
          تاريخ البداية: <strong className="text-white font-black">{startDate}</strong>
        </div>
        <div className="px-3 py-1 rounded-full bg-[#0A0D0B] border border-[#334238] text-white font-extrabold">
          مدة الاشتراك: {durationMonthsLabel ? `${durationMonthsLabel} (${totalDays} يوم)` : `${totalDays} يوم`}
        </div>
        <div className="text-[#A6B5AA]">
          تاريخ النهاية: <strong className="text-[#39A751] font-black">{endDate}</strong>
        </div>
      </div>

      {/* Unified Progress Bar */}
      <div className="w-full h-3.5 rounded-full bg-[#0A0D0B] border border-[#334238] overflow-hidden p-0.5 flex items-center">
        {usedPct > 0 && (
          <div
            style={{ width: `${usedPct}%` }}
            className="h-full bg-[#39A751] rounded-r-full transition-all duration-300"
          />
        )}
        {remainingPct > 0 && (
          <div
            style={{ width: `${remainingPct}%` }}
            className="h-full bg-[#202A23] rounded-l-full transition-all duration-300"
          />
        )}
      </div>

      {/* Bottom Row: Used Days vs Remaining Days (Shown ONCE) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <span className="text-[#A6B5AA]">
          الأيام المنقضية: <strong className="text-white font-extrabold">{usedDays} يوم ({completionPercentage}%)</strong>
        </span>
        <span className="text-[#A6B5AA]">
          الأيام المتبقية:{' '}
          <strong className={remainingDays > 0 ? 'text-[#39A751] font-black' : 'text-amber-400 font-black'}>
            {remainingDays > 0 ? `${remainingDays} يوم` : 'منتهي (0 يوم)'}
          </strong>
        </span>
      </div>
    </div>
  );
};

/**
 * Circular SVG Gauge for Pause Days & Pause Count metrics (Section 12).
 */
export const CircularMetricGauge: React.FC<{
  label: string;
  used: number;
  total: number;
  unitLabel: string;
}> = ({ label, used, total, unitLabel }) => {
  const safeTotal = Math.max(1, total);
  const remaining = Math.max(0, total - used);
  const pct = Math.min(100, Math.round((remaining / safeTotal) * 100));
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
      <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
        <svg className="w-20 h-20 -rotate-90" viewBox="0 0 88 88">
          <circle
            cx="44"
            cy="44"
            r={radius}
            stroke="#18261C"
            strokeWidth="8"
            fill="transparent"
          />
          <circle
            cx="44"
            cy="44"
            r={radius}
            stroke="#39A751"
            strokeWidth="8"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-base font-extrabold text-white tabular-nums">{remaining}</span>
          <span className="text-[10px] text-[#A6B5AA]">متبقي</span>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <h4 className="text-sm font-bold text-white">{label}</h4>
        <div className="text-xs text-[#A6B5AA] flex items-center gap-2">
          <span>
            المستخدم: <strong className="text-white tabular-nums">{used} {unitLabel}</strong>
          </span>
          <span>·</span>
          <span>
            المتبقي: <strong className="text-[#39A751] tabular-nums">{remaining} {unitLabel}</strong>
          </span>
        </div>
        <div className="text-[11px] text-[#A6B5AA]">
          الحد الأقصى للباقة: <span className="tabular-nums text-white">{total} {unitLabel}</span>
        </div>
      </div>
    </div>
  );
};

/**
 * The 3 Visual Showcase Cards for Martial Arts Section (Section 4.5)
 * Rendered as standalone visual artwork cards without overlapping UI text.
 */
export const MartialArtsVisualGallery: React.FC = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
      {/* Visual Card 1: Offer & Pricing Poster Visual */}
      <div className="rounded-2xl overflow-hidden bg-[#1B251E] border border-[#334238] flex flex-col justify-between p-6 relative min-h-[280px]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(57,167,81,0.18),transparent_65%)] pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between">
          <span className="text-xs font-bold text-[#39A751] tracking-wide">
            LIFE GYM MARTIAL ARTS ACADEMY
          </span>
          <Shield className="w-6 h-6 text-[#39A751]" />
        </div>
        <div className="relative z-10 my-6 flex flex-col items-center text-center py-4 px-3 rounded-xl bg-[#18261C]/90 border border-[#334238]">
          <p className="text-xs text-[#A6B5AA] mb-1">العرض الشهري المعتمد — 12 حصة</p>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-black text-[#39A751] tabular-nums">299 ريال</span>
            <span className="text-sm text-[#A6B5AA] line-through tabular-nums">450 ريال</span>
          </div>
          <p className="text-xs text-white mt-2">كيك بوكسينج · ووشو كونغ فو</p>
        </div>
        <div className="relative z-10 flex items-center justify-between text-xs text-[#A6B5AA]">
          <span>إشراف مدربين معتمدين</span>
          <span>للأطفال والشباب</span>
        </div>
      </div>

      {/* Visual Card 2: Wushu Kung Fu Artwork */}
      <div className="rounded-2xl overflow-hidden bg-[#1B251E] border border-[#334238] flex flex-col justify-between p-6 relative min-h-[280px]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(57,167,81,0.2),transparent_65%)] pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between">
          <span className="text-xs font-bold text-[#39A751]">WUSHU KUNG FU</span>
          <Award className="w-6 h-6 text-[#39A751]" />
        </div>
        <div className="relative z-10 my-auto flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#18261C] border border-[#39A751]/40 flex items-center justify-center mb-4">
            <Zap className="w-8 h-8 text-[#39A751]" />
          </div>
          <h4 className="text-lg font-extrabold text-white mb-1">فن الووشو كونغ فو الأصيل</h4>
          <p className="text-xs text-[#A6B5AA] leading-relaxed max-w-xs">
            توازن حركي، مرونة عالية، تركيز ذهني، وبناء شخصية قيادية منضبطة للناشئين والشباب.
          </p>
        </div>
        <div className="relative z-10 text-center text-xs text-[#39A751] font-semibold">
          تدرج معتمد في المهارات القتالية
        </div>
      </div>

      {/* Visual Card 3: Martial Arts Benefits for Children & Youth */}
      <div className="rounded-2xl overflow-hidden bg-[#1B251E] border border-[#334238] flex flex-col justify-between p-6 relative min-h-[280px]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(57,167,81,0.14),transparent_70%)] pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between">
          <span className="text-xs font-bold text-[#39A751]">YOUTH & KIDS DEVELOPMENT</span>
          <Target className="w-6 h-6 text-[#39A751]" />
        </div>
        <div className="relative z-10 my-4 space-y-2.5">
          <h4 className="text-base font-extrabold text-white mb-2">فوائد الألعاب القتالية للأبناء</h4>
          {[
            'تطوير القوة البدنية الشاملة',
            'تعزيز اللياقة البدنية والمرونة',
            'تعزيز الثقة بالنفس والشجاعة',
            'تعزيز الانضباط والتركيز الدراسي',
          ].map((item, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 text-xs text-white bg-[#18261C]/80 px-3 py-2 rounded-lg border border-[#334238]"
            >
              <CheckCircle2 className="w-4 h-4 text-[#39A751] shrink-0" />
              <span>{item}</span>
            </div>
          ))}
        </div>
        <div className="relative z-10 text-xs text-[#A6B5AA] flex items-center justify-between">
          <span>بيئة آمنة ومحفزة</span>
          <Dumbbell className="w-4 h-4 text-[#39A751]" />
        </div>
      </div>
    </div>
  );
};

/**
 * Interactive & Animated 3D Hero Centerpiece:
 * Stylized 3D Studio Athlete on Spin/Cardio Machine matching the user's reference (human head with dark sunglasses,
 * matte black t-shirt with LIFE GYM emerald dumbbell emblem, and #39A751 emerald green shorts & sneakers).
 */
export const HeroTreadmillAthleteVisual: React.FC = () => {
  const [speedMode, setSpeedMode] = useState<'tempo' | 'pro' | 'sprint'>('pro');
  const [phase, setPhase] = useState<number>(0);

  const speedConfig = {
    tempo: {
      label: 'إحماء متوازن',
      rpm: '95',
      bpm: '136',
      kcal: '460',
      resistance: 'LEVEL 08',
      freq: 1.6,
    },
    pro: {
      label: 'أداء احترافي',
      rpm: '128',
      bpm: '164',
      kcal: '720',
      resistance: 'LEVEL 14',
      freq: 2.6,
    },
    sprint: {
      label: 'أقصى قوة',
      rpm: '158',
      bpm: '182',
      kcal: '940',
      resistance: 'LEVEL 20',
      freq: 3.8,
    },
  }[speedMode];

  useEffect(() => {
    let rafId: number;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      setPhase((prev) => (prev + dt * speedConfig.freq * Math.PI * 2) % (Math.PI * 2));
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [speedConfig.freq]);

  // Subtle rhythmic 3D workout cadence motion + flywheel spin angle
  const cadenceY = Math.sin(phase) * 3.5;
  const cadenceTilt = Math.cos(phase) * 0.65;
  const wheelAngleDeg = ((phase / (Math.PI * 2)) * 360).toFixed(1);
  const dashOffset = ((phase / (Math.PI * 2)) * 64).toFixed(1);

  return (
    <div className="relative w-full h-full flex flex-col justify-between select-none">
      {/* Ambient architectural emerald studio backlight */}
      <div
        aria-hidden="true"
        className="absolute -inset-4 bg-[radial-gradient(circle_at_55%_45%,rgba(57,167,81,0.30),rgba(24,38,28,0.18)_55%,transparent_75%)] blur-2xl pointer-events-none"
      />

      {/* Main 3D Showcase Frame */}
      <div className="relative z-10 rounded-3xl bg-[#0A0D0B] border border-[#39A751]/45 shadow-[0_24px_65px_rgba(0,0,0,0.85)] p-4 sm:p-5 overflow-hidden">
        {/* Subtle Studio Rim Glow Backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_60%_38%,rgba(57,167,81,0.16),transparent_62%)] pointer-events-none"
        />

        {/* Top Telemetry Header Bar */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 pb-3 mb-2 border-b border-[#334238]/80">
          <div className="flex items-center gap-2">
            <span className="inline-flex rounded-full h-2.5 w-2.5 bg-[#39A751] shadow-[0_0_8px_#39A751]" />
            <span className="text-xs font-black text-white tracking-wide">
              LIFE GYM <span className="text-[#39A751]">3D STUDIO</span>
            </span>
          </div>

          {/* Interactive Cadence / Speed Selector */}
          <div className="flex items-center gap-1 bg-[#18261C]/90 p-1 rounded-xl border border-[#334238]">
            {(
              [
                { id: 'tempo', label: '95 RPM' },
                { id: 'pro', label: '128 RPM' },
                { id: 'sprint', label: '158 RPM' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSpeedMode(mode.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all tabular-nums ${
                  speedMode === mode.id
                    ? 'bg-[#39A751] text-[#0A0D0B] shadow-sm'
                    : 'text-[#A6B5AA] hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* Central 3D Athlete Stage (Matching Reference image_fb720407 with 3D Human Head & LIFE GYM Emerald Palette) */}
        <div className="relative z-10 w-full h-[390px] sm:h-[440px] flex items-end justify-center overflow-hidden rounded-2xl bg-[#0A0D0B]">
          {/* Top-Left Floating Biometric HUD Cards (Positioned on the open dark left side so the 3D character on the right is 100% unobstructed) */}
          <div
            dir="rtl"
            className="absolute top-3 left-3 z-20 flex flex-col gap-2.5 pointer-events-none"
          >
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#18261C]/90 border border-[#39A751]/60 shadow-lg">
              <div className="w-8 h-8 rounded-xl bg-[#0A0D0B] border border-[#39A751]/50 flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4 text-[#39A751]" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-[10px] font-bold text-[#A6B5AA]">سرعة الدوران</span>
                <span dir="ltr" className="text-sm sm:text-base font-black text-white tabular-nums">
                  {speedConfig.rpm} <span className="text-xs text-[#39A751]">RPM</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#18261C]/85 border border-[#334238] shadow-lg">
              <div className="flex flex-col leading-tight">
                <span className="text-[10px] font-bold text-[#A6B5AA]">نبض القلب النشط</span>
                <span dir="ltr" className="text-sm sm:text-base font-black text-[#39A751] tabular-nums">
                  {speedConfig.bpm} <span className="text-xs text-white">BPM</span>
                </span>
              </div>
              <svg viewBox="0 0 46 24" className="w-9 h-5 shrink-0" aria-hidden="true">
                <polyline
                  points="2,13 12,13 17,4 23,20 29,9 34,13 44,13"
                  fill="none"
                  stroke="#39A751"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* Animated 3D Character + Spin Machine Wrapper */}
          <div
            style={{
              transform: `translateY(${cadenceY.toFixed(2)}px) rotate(${cadenceTilt.toFixed(2)}deg)`,
            }}
            className="relative h-[112%] w-auto aspect-[744/1308] flex items-end justify-center transition-transform duration-75"
          >
            <img
              src="/assets/aistudio/lifegym_3d_athlete.png"
              alt="مجسم ثلاثي الأبعاد لرياضي في نادي لايف جيم"
              className="w-full h-full object-contain object-bottom select-none pointer-events-none"
            />

            {/* Kinetic SVG Overlay synced to the 3D Spin Machine (Flywheel Neon Spin + Console Screen HUD + Floor Energy Ring) */}
            <svg
              viewBox="0 0 744 1308"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <filter id="emeraldNeonGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="6" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* 1. Glowing Holographic Telemetry on the 3D Tablet Console (x: 195..325, y: 495..595) */}
              <g opacity="0.85">
                <polygon
                  points="190,502 315,492 260,415 155,435"
                  fill="rgba(57, 167, 81, 0.12)"
                />
                <line
                  x1="205"
                  y1="502"
                  x2="306"
                  y2="495"
                  stroke="#39A751"
                  strokeWidth="4"
                  strokeLinecap="round"
                  filter="url(#emeraldNeonGlow)"
                />
              </g>

              {/* 2. Animated Spinning Emerald Neon Rim on the 3D Front Flywheel (centered at 322, 995, tilted ellipse) */}
              <g transform="translate(322, 995) rotate(8)">
                <ellipse
                  cx="0"
                  cy="0"
                  rx="62"
                  ry="116"
                  fill="none"
                  stroke="#39A751"
                  strokeWidth="4.5"
                  strokeDasharray="28 22"
                  strokeDashoffset={dashOffset}
                  strokeOpacity="0.82"
                  filter="url(#emeraldNeonGlow)"
                />
                <ellipse
                  cx="0"
                  cy="0"
                  rx="42"
                  ry="80"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeDasharray="14 26"
                  strokeDashoffset={(-Number(dashOffset)).toFixed(1)}
                  strokeOpacity="0.45"
                />
              </g>

              {/* 3. Subtle Emerald Studio Floor Ring Beneath Machine Stabilizers */}
              <ellipse
                cx="420"
                cy="1265"
                rx="260"
                ry="22"
                fill="none"
                stroke="#39A751"
                strokeWidth="2"
                strokeDasharray="16 12"
                strokeDashoffset={dashOffset}
                strokeOpacity="0.45"
              />
            </svg>
          </div>
        </div>

        {/* Bottom Live Telemetry Readout Strip */}
        <div className="relative z-20 grid grid-cols-3 gap-2 sm:gap-3 pt-3 mt-2 border-t border-[#334238]/80 text-center">
          <div className="rounded-2xl bg-[#18261C]/75 border border-[#334238] px-3 py-2.5">
            <div className="text-[10px] font-bold text-[#A6B5AA]">معدل الحرق النشط</div>
            <div className="text-sm sm:text-base font-black text-[#39A751] tabular-nums mt-0.5">
              {speedConfig.kcal} <span className="text-[10px] text-white">سعرة/س</span>
            </div>
          </div>
          <div className="rounded-2xl bg-[#18261C]/75 border border-[#334238] px-3 py-2.5">
            <div className="text-[10px] font-bold text-[#A6B5AA]">مستوى المقاومة</div>
            <div dir="ltr" className="text-sm sm:text-base font-black text-white tabular-nums mt-0.5">
              {speedConfig.resistance}
            </div>
          </div>
          <div className="rounded-2xl bg-[#18261C]/75 border border-[#334238] px-3 py-2.5">
            <div className="text-[10px] font-bold text-[#A6B5AA]">نمط التدريب</div>
            <div className="text-xs sm:text-sm font-black text-[#39A751] mt-0.5 truncate">
              {speedConfig.label}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


