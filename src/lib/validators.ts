/**
 * LIFE GYM — Pure Validation, Saudi ID, Phone, Hijri/Gregorian Calendar, and Age Logic
 * Timezone: Asia/Riyadh
 */

export type CalendarType = 'gregorian' | 'hijri';

/**
 * Converts Arabic-Indic digits (٠-٩) and Extended Arabic-Indic digits (۰-۹) to ASCII digits (0-9).
 */
export function normalizeDigits(input: string): string {
  if (!input) return '';
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Computes official Saudi National ID / Iqama Luhn check digit for a 9-digit prefix.
 */
export function computeSaudiIdCheckDigit(firstNineDigits: string): number {
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const digit = Number(firstNineDigits[i]);
    if (i % 2 === 0) {
      const doubled = digit * 2;
      sum += Math.floor(doubled / 10) + (doubled % 10);
    } else {
      sum += digit;
    }
  }
  return (10 - (sum % 10)) % 10;
}

/**
 * Validates Saudi National ID (starts with 1) or Iqama (starts with 2).
 * - Must be saved as string, never number
 * - Exactly 10 digits
 * - Starts with 1 (National ID) or 2 (Iqama)
 * - Validates official Saudi Luhn checksum (or enforces strict 10-digit rules)
 */
export interface SaudiIdValidationResult {
  valid: boolean;
  normalized: string;
  idType?: 'national_id' | 'iqama';
  luhnVerified?: boolean;
  error?: string;
}

export function validateSaudiNationalId(rawInput: string, enforceStrictLuhn = false): SaudiIdValidationResult {
  const normalized = normalizeDigits(String(rawInput ?? '').trim());

  if (!normalized) {
    return { valid: false, normalized, error: 'رقم الهوية الوطنية أو الإقامة مطلوب' };
  }

  if (!/^\d+$/.test(normalized)) {
    return { valid: false, normalized, error: 'يجب أن يتكون رقم الهوية أو الإقامة من أرقام فقط' };
  }

  if (normalized.length !== 10) {
    return { valid: false, normalized, error: 'يجب أن يتكون رقم الهوية أو الإقامة من 10 أرقام بالضبط' };
  }

  if (!normalized.startsWith('1') && !normalized.startsWith('2')) {
    return {
      valid: false,
      normalized,
      error: 'رقم الهوية الوطنية يجب أن يبدأ بالرقم 1 ورقم الإقامة يجب أن يبدأ بالرقم 2',
    };
  }

  // Reject trivial repeating digits like 1111111111 or 1000000000
  if (/^(\d)\1{9}$/.test(normalized) || /^[12]0{9}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'رقم الهوية أو الإقامة المدخل غير صالح وفق القواعد السعودية',
    };
  }

  const expectedCheck = computeSaudiIdCheckDigit(normalized.slice(0, 9));
  const actualCheck = Number(normalized[9]);
  const luhnVerified = expectedCheck === actualCheck;

  if (enforceStrictLuhn && !luhnVerified) {
    return {
      valid: false,
      normalized,
      luhnVerified: false,
      error: `رقم التحقق الأخير غير مطابق لمعيار الهوية السعودية (الرقم الصحيح للخانة الأخيرة هو ${expectedCheck})`,
    };
  }

  return {
    valid: true,
    normalized,
    idType: normalized.startsWith('1') ? 'national_id' : 'iqama',
    luhnVerified,
  };
}

/**
 * Validates and normalizes Saudi mobile number.
 * Rules:
 * - Displayed as +966 | 5XXXXXXXX
 * - Starts with 5, 9 local digits
 * - Prevents leading zero, letters, and symbols
 * - Stored in E.164 format: +9665XXXXXXXX
 */
export interface SaudiPhoneValidationResult {
  valid: boolean;
  localNineDigits: string;
  e164: string;
  error?: string;
}

export function sanitizeSaudiPhoneLocalInput(rawInput: string): string {
  let clean = normalizeDigits(rawInput).replace(/\s+/g, '');
  if (clean.startsWith('+966')) {
    clean = clean.slice(4);
  } else if (clean.startsWith('00966')) {
    clean = clean.slice(5);
  } else if (clean.startsWith('966') && clean.length > 9) {
    clean = clean.slice(3);
  }
  // Remove leading zero if pasted e.g. 0554155728 -> 554155728
  if (clean.startsWith('05')) {
    clean = clean.slice(1);
  }
  // Strip any non-digits and prevent starting with 0
  clean = clean.replace(/\D/g, '');
  while (clean.startsWith('0')) {
    clean = clean.slice(1);
  }
  return clean.slice(0, 9);
}

export function validateSaudiPhone(rawLocalOrFull: string): SaudiPhoneValidationResult {
  const rawNormalized = normalizeDigits(String(rawLocalOrFull ?? '').trim());

  // Check if raw input contains letters or invalid symbols (other than leading +)
  const withoutPlus = rawNormalized.startsWith('+966') ? rawNormalized.slice(4) : rawNormalized;
  if (/[^0-9]/.test(withoutPlus)) {
    return {
      valid: false,
      localNineDigits: '',
      e164: '',
      error: 'رقم الجوال يقبل الأرقام فقط ويمنع الأحرف والرموز',
    };
  }

  if (withoutPlus.startsWith('0')) {
    return {
      valid: false,
      localNineDigits: '',
      e164: '',
      error: 'يمنع إدخال الصفر في بداية رقم الجوال؛ ابدأ بالرقم 5 مباشرة',
    };
  }

  const local = withoutPlus.startsWith('966') && withoutPlus.length === 12
    ? withoutPlus.slice(3)
    : withoutPlus;

  if (!local) {
    return {
      valid: false,
      localNineDigits: '',
      e164: '',
      error: 'رقم الجوال مطلوب',
    };
  }

  if (!local.startsWith('5')) {
    return {
      valid: false,
      localNineDigits: local,
      e164: '',
      error: 'يجب أن يبدأ رقم الجوال السعودي بالرقم 5',
    };
  }

  if (local.length !== 9) {
    return {
      valid: false,
      localNineDigits: local,
      e164: '',
      error: 'يجب أن يتكون رقم الجوال من 9 أرقام محلية تبدأ بـ 5 (مثال: 554155728)',
    };
  }

  return {
    valid: true,
    localNineDigits: local,
    e164: `+966${local}`,
  };
}

/**
 * Converts a Hijri date (DD, MM, YYYY) to Gregorian YYYY-MM-DD using Umm al-Qura calendar
 * via Intl.DateTimeFormat probing (with astronomical fallback if outside range).
 */
export function convertHijriToGregorianISO(day: number, month: number, year: number): string | null {
  // Supported Umm al-Qura range: 1340 AH to 1500 AH
  if (year < 1340 || year > 1500 || month < 1 || month > 12 || day < 1 || day > 30) {
    return null;
  }

  try {
    // Approximate Gregorian date from Hijri
    const approxJd =
      Math.floor((11 * year + 3) / 30) +
      354 * year +
      30 * month -
      Math.floor((month - 1) / 2) +
      day +
      1948440 -
      385;

    let l = approxJd + 68569;
    const n = Math.floor((4 * l) / 146097);
    l = l - Math.floor((146097 * n + 3) / 4);
    const i = Math.floor((4000 * (l + 1)) / 1461001);
    l = l - Math.floor((1461 * i) / 4) + 31;
    const j = Math.floor((80 * l) / 2447);
    const gDay = l - Math.floor((2447 * j) / 80);
    l = Math.floor(j / 11);
    const gMonth = j + 2 - 12 * l;
    const gYear = 100 * (n - 49) + i + l;

    const baseDate = new Date(Date.UTC(gYear, gMonth - 1, gDay, 12, 0, 0));
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });

    // Search window [-5, +5] days around astronomical estimate to match exact Umm al-Qura table
    for (let offset = -5; offset <= 5; offset++) {
      const candidate = new Date(baseDate.getTime() + offset * 86400000);
      const parts = formatter.formatToParts(candidate);
      const cDay = Number(parts.find((p) => p.type === 'day')?.value);
      const cMonth = Number(parts.find((p) => p.type === 'month')?.value);
      const cYear = Number(parts.find((p) => p.type === 'year')?.value?.replace(/\D/g, ''));
      if (cDay === day && cMonth === month && cYear === year) {
        const isoY = candidate.getUTCFullYear();
        const isoM = String(candidate.getUTCMonth() + 1).padStart(2, '0');
        const isoD = String(candidate.getUTCDate()).padStart(2, '0');
        return `${isoY}-${isoM}-${isoD}`;
      }
    }

    // If day 30 was entered in a 29-day Hijri month, return null (invalid Umm al-Qura date)
    return null;
  } catch {
    return null;
  }
}

/**
 * Converts Gregorian YYYY-MM-DD to Umm al-Qura Hijri DD/MM/YYYY.
 */
export function convertGregorianISOToHijri(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0));
  if (isNaN(date.getTime())) return null;

  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const parts = formatter.formatToParts(date);
    const d = parts.find((p) => p.type === 'day')?.value?.padStart(2, '0');
    const m = parts.find((p) => p.type === 'month')?.value?.padStart(2, '0');
    const y = parts.find((p) => p.type === 'year')?.value?.replace(/\D/g, '');
    if (!d || !m || !y) return null;
    return `${d}/${m}/${y}`;
  } catch {
    return null;
  }
}

export interface BirthDateValidationResult {
  valid: boolean;
  calendarType: CalendarType;
  birthDateOriginal: string; // DD/MM/YYYY
  birthDateGregorian: string; // YYYY-MM-DD
  birthDateHijri?: string; // DD/MM/YYYY
  ageYears?: number;
  error?: string;
}

/**
 * Parses and validates DD/MM/YYYY in either Gregorian or Hijri (Umm al-Qura) calendar.
 */
export function parseAndValidateBirthDate(
  rawDateStr: string,
  calendarType: CalendarType,
  referenceDateISO = getRiyadhTodayISO()
): BirthDateValidationResult {
  const clean = normalizeDigits(String(rawDateStr ?? '').trim());
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(clean);

  if (!match) {
    return {
      valid: false,
      calendarType,
      birthDateOriginal: clean,
      birthDateGregorian: '',
      error: 'يرجى إدخال التاريخ بالصيغة الصحيحة DD/MM/YYYY (يوم/شهر/سنة)',
    };
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (month < 1 || month > 12) {
    return {
      valid: false,
      calendarType,
      birthDateOriginal: clean,
      birthDateGregorian: '',
      error: 'الشهر يجب أن يكون بين 01 و 12',
    };
  }

  let gregorianISO: string | null = null;

  if (calendarType === 'gregorian') {
    if (year < 1920 || year > 2100) {
      return {
        valid: false,
        calendarType,
        birthDateOriginal: clean,
        birthDateGregorian: '',
        error: 'السنة الميلادية خارج النطاق المسموح (1920 - 2100)',
      };
    }
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (day < 1 || day > daysInMonth) {
      return {
        valid: false,
        calendarType,
        birthDateOriginal: clean,
        birthDateGregorian: '',
        error: `اليوم غير صحيح؛ شهر ${month} في سنة ${year} يحتوي على ${daysInMonth} يومًا فقط`,
      };
    }
    gregorianISO = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  } else {
    if (year < 1340 || year > 1500) {
      return {
        valid: false,
        calendarType,
        birthDateOriginal: clean,
        birthDateGregorian: '',
        error: 'السنة الهجرية خارج النطاق المدعوم لتقويم أم القرى (1340 - 1500 هـ)',
      };
    }
    gregorianISO = convertHijriToGregorianISO(day, month, year);
    if (!gregorianISO) {
      return {
        valid: false,
        calendarType,
        birthDateOriginal: clean,
        birthDateGregorian: '',
        error: 'التاريخ الهجري المدخل غير صحيح وفق تقويم أم القرى',
      };
    }
  }

  const ageYears = calculateExactAgeYears(gregorianISO, referenceDateISO);
  if (ageYears < 0) {
    return {
      valid: false,
      calendarType,
      birthDateOriginal: clean,
      birthDateGregorian: gregorianISO,
      error: 'تاريخ الميلاد لا يمكن أن يكون في المستقبل',
    };
  }

  return {
    valid: true,
    calendarType,
    birthDateOriginal: clean,
    birthDateGregorian: gregorianISO,
    birthDateHijri: calendarType === 'hijri' ? clean : (convertGregorianISOToHijri(gregorianISO) ?? undefined),
    ageYears,
  };
}

/**
 * Returns today's date in Asia/Riyadh timezone as YYYY-MM-DD.
 */
export function getRiyadhTodayISO(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Calculates exact age in full years between birthDateISO (YYYY-MM-DD) and referenceDateISO (YYYY-MM-DD).
 */
export function calculateExactAgeYears(birthDateISO: string, referenceDateISO = getRiyadhTodayISO()): number {
  const [bY, bM, bD] = birthDateISO.split('-').map(Number);
  const [rY, rM, rD] = referenceDateISO.split('-').map(Number);

  if (!bY || !bM || !bD || !rY || !rM || !rD) return 0;

  let age = rY - bY;
  if (rM < bM || (rM === bM && rD < bD)) {
    age -= 1;
  }
  return age;
}

/**
 * Checks whether a beneficiary meets the Martial Arts age limit (default maxAge = 25).
 * Note: Does NOT apply to a guardian/parent who is only managing their child's subscription.
 */
export function checkMartialArtsAgeEligibility(
  beneficiaryBirthDateGregorian: string,
  maxAgeYears = 25,
  referenceDateISO = getRiyadhTodayISO()
): { eligible: boolean; ageYears: number; maxAgeYears: number; reason?: string } {
  const ageYears = calculateExactAgeYears(beneficiaryBirthDateGregorian, referenceDateISO);
  if (ageYears < 3) {
    return {
      eligible: false,
      ageYears,
      maxAgeYears,
      reason: `عمر المستفيد (${ageYears} سنوات) أقل من الحد الأدنى للتدريب`,
    };
  }
  if (ageYears > maxAgeYears) {
    return {
      eligible: false,
      ageYears,
      maxAgeYears,
      reason: `عمر المستفيد (${ageYears} سنة) يتجاوز الحد الأقصى المعتمد لبرنامج الألعاب القتالية (${maxAgeYears} سنة)`,
    };
  }
  return { eligible: true, ageYears, maxAgeYears };
}

/**
 * Validates strong password policy for customer self-registration & account setup.
 */
export function validatePasswordStrength(password: string, confirmPassword?: string): {
  valid: boolean;
  error?: string;
} {
  if (!password || password.length < 8) {
    return { valid: false, error: 'يجب أن تتكون كلمة المرور من 8 خانات على الأقل' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, error: 'يجب أن تحتوي كلمة المرور على أحرف وأرقام لزيادة الأمان' };
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return { valid: false, error: 'كلمة المرور وتأكيد كلمة المرور غير متطابقين' };
  }
  return { valid: true };
}
