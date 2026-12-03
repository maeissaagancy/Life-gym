import React, { useRef, useState, useEffect } from 'react';
import {
  CalendarType,
  normalizeDigits,
  sanitizeSaudiPhoneLocalInput,
  validateSaudiPhone,
  parseAndValidateBirthDate,
  validateSaudiNationalId,
  computeSaudiIdCheckDigit,
} from '../lib/validators.ts';
import { Calendar, Phone, CreditCard, CheckCircle2, AlertCircle } from 'lucide-react';

interface SaudiPhoneInputProps {
  value: string;
  onChange: (localDigits: string, e164: string) => void;
  label?: string;
  id?: string;
  required?: boolean;
  error?: string;
}

export const SaudiPhoneInput: React.FC<SaudiPhoneInputProps> = ({
  value,
  onChange,
  label = 'رقم الجوال السعودي',
  id = 'saudi-phone-input',
  required = true,
  error,
}) => {
  const localValue = sanitizeSaudiPhoneLocalInput(value);
  const validation = validateSaudiPhone(localValue);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const sanitized = sanitizeSaudiPhoneLocalInput(raw);
    onChange(sanitized, sanitized.length === 9 ? `+966${sanitized}` : sanitized);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    const sanitized = sanitizeSaudiPhoneLocalInput(pasted);
    onChange(sanitized, sanitized.length === 9 ? `+966${sanitized}` : sanitized);
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-bold text-[#A6B5AA]">
        {label} {required && <span className="text-[#39A751]">*</span>}
      </label>
      <div
        dir="ltr"
        className="flex items-center rounded-xl bg-[#0A0D0B] border border-[#334238] focus-within:border-[#39A751] transition-colors overflow-hidden"
      >
        <div
          aria-label="مفتاح الدولة الثابت +966"
          className="px-3.5 py-2.5 bg-[#18261C] text-[#39A751] font-bold text-sm border-r border-[#334238] select-none shrink-0 tabular-nums flex items-center gap-1.5"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>+966</span>
        </div>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          maxLength={9}
          value={localValue}
          onChange={handleInputChange}
          onPaste={handlePaste}
          placeholder="5XXXXXXXX"
          className="w-full px-3.5 py-2.5 bg-transparent text-white text-sm font-medium tabular-nums focus:outline-none placeholder:text-[#A6B5AA]/40"
        />
      </div>
      <div className="flex items-center justify-between text-[11px]">
        {error ? (
          <span className="text-red-400 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {error}
          </span>
        ) : localValue.length > 0 && !validation.valid ? (
          <span className="text-amber-400 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {validation.error}
          </span>
        ) : validation.valid ? (
          <span className="text-[#39A751] flex items-center gap-1 tabular-nums">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            صيغة E.164 المعتمدة: {validation.e164}
          </span>
        ) : (
          <span className="text-[#A6B5AA]">يبدأ بالرقم 5 ويتكون من 9 أرقام دون الصفر الأول</span>
        )}
      </div>
    </div>
  );
};

interface SaudiNationalIdInputProps {
  value: string;
  onChange: (val: string) => void;
  label?: string;
  id?: string;
  error?: string;
}

export const SaudiNationalIdInput: React.FC<SaudiNationalIdInputProps> = ({
  value,
  onChange,
  label = 'رقم الهوية الوطنية أو الإقامة',
  id = 'saudi-national-id',
  error,
}) => {
  const cleanValue = normalizeDigits(value).replace(/\D/g, '').slice(0, 10);
  const validation = validateSaudiNationalId(cleanValue);

  const generateSampleValidSaudiId = () => {
    const prefix = `10${Math.floor(1000000 + Math.random() * 8999999)}`;
    const check = computeSaudiIdCheckDigit(prefix);
    onChange(`${prefix}${check}`);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="block text-xs font-bold text-[#A6B5AA]">
          {label} <span className="text-[#39A751]">*</span>
        </label>
        <button
          type="button"
          onClick={generateSampleValidSaudiId}
          className="text-[11px] text-[#39A751] hover:underline whitespace-nowrap"
        >
          توليد رقم قياسي للتجربة
        </button>
      </div>
      <div className="relative">
        <input
          id={id}
          dir="ltr"
          type="text"
          inputMode="numeric"
          maxLength={10}
          value={cleanValue}
          onChange={(e) => {
            const norm = normalizeDigits(e.target.value).replace(/\D/g, '').slice(0, 10);
            onChange(norm);
          }}
          placeholder="1XXXXXXXXX أو 2XXXXXXXXX"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm font-medium tabular-nums focus:outline-none text-left"
        />
        <CreditCard className="w-4 h-4 text-[#A6B5AA] absolute right-3.5 top-3 pointer-events-none" />
      </div>
      <div className="text-[11px]">
        {error ? (
          <span className="text-red-400">{error}</span>
        ) : cleanValue.length > 0 && !validation.valid ? (
          <span className="text-amber-400">{validation.error}</span>
        ) : validation.valid ? (
          <span className="text-[#39A751]">
            {validation.idType === 'national_id' ? 'هوية وطنية سعودية (تبدأ بـ 1)' : 'هوية مقيم / إقامة (تبدأ بـ 2)'} — 10 أرقام صحيحة
          </span>
        ) : (
          <span className="text-[#A6B5AA]">10 أرقام (1 للهوية الوطنية، 2 للإقامة)</span>
        )}
      </div>
    </div>
  );
};

interface BirthDateInputProps {
  calendarType: CalendarType;
  value: string; // DD/MM/YYYY
  onChange: (calendarType: CalendarType, formattedDate: string, gregorianISO: string) => void;
  label?: string;
  error?: string;
}

/**
 * Segmented DD/MM/YYYY input with auto-advance from Day (2 digits) -> Month (2 digits) -> Year (4 digits),
 * paste support, Arabic/English numeral support, and Hijri Umm al-Qura conversion.
 */
export const BirthDateInput: React.FC<BirthDateInputProps> = ({
  calendarType,
  value,
  onChange,
  label = 'تاريخ الميلاد',
  error,
}) => {
  const parts = (value || '').split('/');
  const [day, setDay] = useState(parts[0] || '');
  const [month, setMonth] = useState(parts[1] || '');
  const [year, setYear] = useState(parts[2] || '');

  const dayRef = useRef<HTMLInputElement>(null);
  const monthRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = (value || '').split('/');
    if (p.length === 3) {
      setDay(p[0]);
      setMonth(p[1]);
      setYear(p[2]);
    }
  }, [value]);

  const emitChange = (nextCal: CalendarType, d: string, m: string, y: string) => {
    const combined = d || m || y ? `${d}/${m}/${y}` : '';
    const check = parseAndValidateBirthDate(combined, nextCal);
    onChange(nextCal, combined, check.valid ? check.birthDateGregorian : '');
  };

  const handleDayChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = normalizeDigits(e.target.value).replace(/\D/g, '').slice(0, 2);
    setDay(v);
    emitChange(calendarType, v, month, year);
    if (v.length === 2) {
      monthRef.current?.focus();
      monthRef.current?.select();
    }
  };

  const handleMonthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = normalizeDigits(e.target.value).replace(/\D/g, '').slice(0, 2);
    setMonth(v);
    emitChange(calendarType, day, v, year);
    if (v.length === 2) {
      yearRef.current?.focus();
      yearRef.current?.select();
    }
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = normalizeDigits(e.target.value).replace(/\D/g, '').slice(0, 4);
    setYear(v);
    emitChange(calendarType, day, month, v);
  };

  const handleFullPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = normalizeDigits(e.clipboardData.getData('text')).trim();
    const slashMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(text);
    const digitsOnly = text.replace(/\D/g, '');

    if (slashMatch) {
      e.preventDefault();
      const d = slashMatch[1].padStart(2, '0');
      const m = slashMatch[2].padStart(2, '0');
      const y = slashMatch[3];
      setDay(d);
      setMonth(m);
      setYear(y);
      emitChange(calendarType, d, m, y);
      yearRef.current?.focus();
    } else if (digitsOnly.length === 8) {
      e.preventDefault();
      const d = digitsOnly.slice(0, 2);
      const m = digitsOnly.slice(2, 4);
      const y = digitsOnly.slice(4, 8);
      setDay(d);
      setMonth(m);
      setYear(y);
      emitChange(calendarType, d, m, y);
      yearRef.current?.focus();
    }
  };

  const combinedStr = day || month || year ? `${day}/${month}/${year}` : '';
  const validation = parseAndValidateBirthDate(combinedStr, calendarType);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-[#A6B5AA]">
          {label} <span className="text-[#39A751]">*</span>
        </label>
        <div className="inline-flex rounded-lg bg-[#18261C] p-0.5 border border-[#334238]">
          <button
            type="button"
            onClick={() => {
              const sampleYear = year.length === 4 && Number(year) < 1600 ? '2008' : year;
              setYear(sampleYear);
              emitChange('gregorian', day, month, sampleYear);
            }}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors whitespace-nowrap ${
              calendarType === 'gregorian'
                ? 'bg-[#39A751] text-[#0A0D0B]'
                : 'text-[#A6B5AA] hover:text-white'
            }`}
          >
            ميلادي
          </button>
          <button
            type="button"
            onClick={() => {
              const sampleYear = year.length === 4 && Number(year) > 1600 ? '1430' : year;
              setYear(sampleYear);
              emitChange('hijri', day, month, sampleYear);
            }}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors whitespace-nowrap ${
              calendarType === 'hijri'
                ? 'bg-[#39A751] text-[#0A0D0B]'
                : 'text-[#A6B5AA] hover:text-white'
            }`}
          >
            هجري (أم القرى)
          </button>
        </div>
      </div>

      <div
        dir="ltr"
        className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] focus-within:border-[#39A751] transition-colors"
      >
        <div className="flex items-center gap-1.5 flex-1">
          <input
            ref={dayRef}
            type="text"
            inputMode="numeric"
            aria-label="يوم الميلاد DD"
            placeholder="DD"
            maxLength={2}
            value={day}
            onChange={handleDayChange}
            onPaste={handleFullPaste}
            onBlur={() => {
              if (day.length === 1 && day !== '0') {
                const padded = day.padStart(2, '0');
                setDay(padded);
                emitChange(calendarType, padded, month, year);
              }
            }}
            className="w-10 text-center bg-[#18261C] border border-[#334238] rounded-lg py-1 text-sm font-bold text-white tabular-nums focus:outline-none focus:border-[#39A751]"
          />
          <span className="text-[#39A751] font-bold select-none">/</span>
          <input
            ref={monthRef}
            type="text"
            inputMode="numeric"
            aria-label="شهر الميلاد MM"
            placeholder="MM"
            maxLength={2}
            value={month}
            onChange={handleMonthChange}
            onPaste={handleFullPaste}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && month.length === 0) {
                dayRef.current?.focus();
              }
            }}
            onBlur={() => {
              if (month.length === 1 && month !== '0') {
                const padded = month.padStart(2, '0');
                setMonth(padded);
                emitChange(calendarType, day, padded, year);
              }
            }}
            className="w-10 text-center bg-[#18261C] border border-[#334238] rounded-lg py-1 text-sm font-bold text-white tabular-nums focus:outline-none focus:border-[#39A751]"
          />
          <span className="text-[#39A751] font-bold select-none">/</span>
          <input
            ref={yearRef}
            type="text"
            inputMode="numeric"
            aria-label="سنة الميلاد YYYY"
            placeholder={calendarType === 'hijri' ? '1445' : '2005'}
            maxLength={4}
            value={year}
            onChange={handleYearChange}
            onPaste={handleFullPaste}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && year.length === 0) {
                monthRef.current?.focus();
              }
            }}
            className="w-16 text-center bg-[#18261C] border border-[#334238] rounded-lg py-1 text-sm font-bold text-white tabular-nums focus:outline-none focus:border-[#39A751]"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-[#A6B5AA]">
          <span className="tabular-nums">DD/MM/YYYY</span>
          <Calendar className="w-4 h-4 text-[#39A751]" />
        </div>
      </div>

      <div className="text-[11px]">
        {error ? (
          <span className="text-red-400">{error}</span>
        ) : combinedStr.length >= 8 && !validation.valid ? (
          <span className="text-amber-400">{validation.error}</span>
        ) : validation.valid ? (
          <div className="flex flex-wrap items-center gap-2 text-[#39A751]">
            <span>العمر الفعلي: <strong className="tabular-nums">{validation.ageYears} سنة</strong></span>
            <span>·</span>
            <span>الميلادي: <strong className="tabular-nums">{validation.birthDateGregorian}</strong></span>
            {validation.birthDateHijri && (
              <>
                <span>·</span>
                <span>الهجري: <strong className="tabular-nums">{validation.birthDateHijri} هـ</strong></span>
              </>
            )}
          </div>
        ) : (
          <span className="text-[#A6B5AA]">
            يدعم الأرقام العربية والإنجليزية والانتقال التلقائي بين اليوم والشهر والسنة
          </span>
        )}
      </div>
    </div>
  );
};
