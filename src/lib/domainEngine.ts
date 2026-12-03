/**
 * LIFE GYM — Complete Relational Domain & Transaction Engine
 * Implements all 26 relational entities, RBAC, OTP security, Calendar math (Asia/Riyadh),
 * Gym & Martial Arts memberships, Child/Dependent management, Independent Account Linking,
 * and Atomic Attendance Deduction & Reversal.
 */

import {
  type CalendarType,
  validateSaudiNationalId,
  validateSaudiPhone,
  parseAndValidateBirthDate,
  checkMartialArtsAgeEligibility,
  validatePasswordStrength,
  getRiyadhTodayISO,
} from './validators.ts';

// ==========================================
// 1. ENTITIES & RELATIONAL TABLES
// ==========================================

export type AccountStatus = 'pending_verification' | 'pending_setup' | 'active' | 'suspended';

export interface CustomerProfile {
  uid: string;
  membershipNumber: string; // Single unified membership number per customer linked to their phone
  fullName: string;
  nationalId: string; // Stored strictly as 10-char string
  email: string;
  phone: string; // E.164: +9665XXXXXXXX
  calendarType: CalendarType;
  birthDateOriginal: string; // DD/MM/YYYY
  birthDateGregorian: string; // YYYY-MM-DD
  emailVerified: boolean;
  accountStatus: AccountStatus;
  passwordHash?: string; // Never plaintext
  createdByStaffId?: string;
  setupTokenHash?: string;
  adminNotes?: string;
  isArchived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StaffRoleCode =
  | 'system_admin'
  | 'club_manager'
  | 'receptionist'
  | 'subscriptions_officer'
  | 'attendance_officer'
  | 'finance_auditor';

export type PermissionCode =
  | 'manage_customers'
  | 'manage_children'
  | 'manage_plans'
  | 'review_payments'
  | 'activate_memberships'
  | 'record_attendance'
  | 'reverse_attendance'
  | 'renew_memberships'
  | 'pause_memberships'
  | 'freeze_memberships'
  | 'manage_cms'
  | 'manage_staff'
  | 'view_reports'
  | 'view_audit_logs';

export interface StaffProfile {
  id: string;
  uid?: string;
  fullName: string;
  email: string;
  phone: string;
  roleCode: StaffRoleCode;
  roleTitleAr: string;
  active: boolean;
  createdAt: string;
}

export interface CustomerDependent {
  id: string;
  guardianUid: string;
  linkedAccountUid?: string; // If child has an eligible independent account linked
  fullName: string;
  nationalId: string; // 10-char string
  relationship: 'ابن' | 'ابنة' | 'أخ أصغر' | 'أخت صغرى' | 'تابع';
  calendarType: CalendarType;
  birthDateOriginal: string; // DD/MM/YYYY
  birthDateGregorian: string; // YYYY-MM-DD
  guardianConsent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DependentAccountLink {
  id: string;
  dependentId: string;
  guardianUid: string;
  independentAccountUid: string;
  verifiedByGuardian: boolean;
  linkedAt: string;
}

export interface OtpChallengeRecord {
  id: string;
  email: string;
  targetUid: string;
  purpose: 'self_register' | 'staff_manual_setup' | 'child_independent_account';
  otpHash: string; // Non-plaintext hash
  expiresAtMs: number;
  resendAvailableAtMs: number;
  attempts: number;
  maxAttempts: number;
  used: boolean;
  invalidated: boolean;
  createdAt: string;
}

export interface DispatchedEmailNotification {
  id: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  otpCodePreviewForSandbox?: string; // Only for sandbox inbox UI testing, never in server console logs
  setupLink?: string;
  providerStatus: 'sent_via_provider' | 'pending_smtp_config';
  sentAt: string;
}

// ==========================================
// 2. GYM & MARTIAL ARTS PLANS AND MEMBERSHIPS
// ==========================================

export type OfferDisplayMode = 'range' | 'until_date' | 'limited_time' | 'hidden';

export interface GymPlan {
  id: string;
  name: string;
  durationMonths: number;
  BonusDays: number;
  priceSar: number;
  previousPriceSar: number;
  vatPercentage: number;
  allowPause: boolean;
  maxPauseCount: number;
  maxPauseDaysTotal: number;
  badgeText?: string;
  cardAccessText?: string;
  showAccessText?: boolean;
  showPauseInfo?: boolean;
  offerDisplayMode?: OfferDisplayMode;
  offerStartsAt?: string;
  offerEndsAt?: string;
  displayOrder: number;
  isPublished: boolean;
}

export type MembershipStatus = 'active' | 'paused' | 'frozen' | 'expired' | 'cancelled';

export interface GymMembership {
  id: string;
  membershipNumber: string; // Customer's unified membership number linked to their phone
  customerUid: string; // Account owner
  beneficiaryId: string; // Customer UID
  beneficiaryName: string;
  planId: string;
  planName: string;
  planSnapshot: GymPlan; // Saved copy of plan terms at activation
  pricePaidSar?: number; // Price paid for current subscription package
  lastActionBadge?: 'تم التمديد' | 'تم التجديد';
  status: MembershipStatus;
  startDate: string; // YYYY-MM-DD
  baseEndDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (after pauses, extensions, bonus days)
  bonusDaysAdded: number;
  extensionDaysAdded: number;
  pauseDaysUsed: number;
  pauseCountUsed: number;
  sourceRequestId: string;
  activatedByStaffId: string;
  createdAt: string;
  updatedAt: string;
}

export interface SportsProgram {
  id: string;
  code: 'kickboxing' | 'wushu_kungfu' | string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  maxAgeYears: number; // Default 25
  isActive: boolean;
}

export type SessionBalanceType = 'total_duration' | 'weekly' | 'monthly';

export interface SportsPlan {
  id: string;
  name: string;
  allowedProgramIds: string[]; // e.g., ['prog_kickboxing', 'prog_kungfu']
  allowedSportsLabel: string;
  ageGroupLabel: string;
  maxAgeYears: number; // Default 25, configurable per plan
  durationMonths: number;
  BonusDays?: number;
  priceSar: number;
  previousPriceSar: number;
  balanceType: SessionBalanceType;
  totalSessions: number; // e.g., 12 sessions per month (shared pool, NOT multiplied per sport)
  periodSessionsLimit: number; // e.g., 12 for monthly, 3 for weekly
  allowCarryover: boolean;
  allowPause: boolean;
  maxPauseCount: number;
  maxPauseDaysTotal: number;
  cardAccessText?: string;
  showAccessText?: boolean;
  showPauseInfo?: boolean;
  offerDisplayMode?: OfferDisplayMode;
  offerStartsAt?: string;
  offerEndsAt?: string;
  displayOrder: number;
  isPublished: boolean;
}

export interface SportsMembership {
  id: string;
  membershipNumber: string; // Customer's unified membership number linked to their phone
  accountOwnerUid: string; // Father/guardian UID or Adult self UID
  beneficiaryType: 'self' | 'dependent';
  beneficiaryId: string; // Customer UID (if self) or CustomerDependent.id (if child)
  beneficiaryName: string;
  guardianName?: string;
  planId: string;
  planName: string;
  selectedSportProgramId: string;
  selectedSportName: string;
  planSnapshot: SportsPlan;
  pricePaidSar?: number;
  lastActionBadge?: 'تم التمديد' | 'تم التجديد';
  status: MembershipStatus;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  balanceType: SessionBalanceType;
  totalSessionsAllocated: number;
  sessionsUsed: number;
  sessionsRemaining: number;
  currentPeriodSessionsAllocated: number;
  currentPeriodSessionsUsed: number;
  currentPeriodSessionsRemaining: number;
  currentPeriodStartDate: string;
  currentPeriodEndDate: string;
  pauseDaysUsed: number;
  pauseCountUsed: number;
  sourceRequestId: string;
  activatedByStaffId: string;
  createdAt: string;
  updatedAt: string;
}

export interface SportsAttendanceRecord {
  id: string;
  membershipId: string;
  membershipNumber: string;
  accountOwnerUid: string;
  beneficiaryType: 'self' | 'dependent';
  beneficiaryId: string;
  beneficiaryName: string;
  sportProgramId: string;
  sportName: string;
  attendanceDate: string; // YYYY-MM-DD in Asia/Riyadh
  attendanceTime: string; // HH:mm in Asia/Riyadh
  status: 'present' | 'reversed';
  remainingBalanceAfter: number;
  recordedByStaffId: string;
  recordedByStaffName: string;
  idempotencyKey: string;
  reversalReason?: string;
  reversedByStaffId?: string;
  reversedAt?: string;
  createdAt: string;
}

export interface SubscriptionRequest {
  id: string;
  requestNumber: string;
  requesterUid: string;
  requesterName: string;
  requesterPhone: string;
  beneficiaryType: 'self' | 'dependent';
  beneficiaryId: string;
  beneficiaryName: string;
  beneficiaryBirthDateGregorian: string;
  planCategory: 'gym' | 'martial_arts';
  planId: string;
  planName: string;
  selectedSportProgramId?: string;
  selectedSportName?: string;
  amountSar: number;
  requestStatus: 'pending_review' | 'approved' | 'rejected' | 'cancelled';
  paymentStatus: 'unverified' | 'verified' | 'rejected';
  paymentMethod?: 'bank_transfer' | 'mada_pos' | 'cash_at_club';
  paymentReference?: string;
  rejectionReason?: string;
  reviewedByStaffId?: string;
  reviewedAt?: string;
  resultingMembershipId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MembershipOperationLog {
  id: string;
  membershipCategory: 'gym' | 'martial_arts';
  membershipId: string;
  membershipNumber: string;
  beneficiaryName: string;
  operationType: 'pause' | 'resume' | 'extend' | 'bonus_days' | 'freeze' | 'unfreeze' | 'renew';
  operationStatusLabel?: 'تم التمديد' | 'تم التجديد' | 'تم الإيقاف' | 'تم التجميد' | 'تم الاستئناف';
  monthsAffected?: number;
  daysAffected: number;
  planId?: string;
  planName?: string;
  planPriceSar?: number;
  reason: string;
  beforeState: {
    status: MembershipStatus;
    endDate: string;
    pauseDaysUsed: number;
  };
  afterState: {
    status: MembershipStatus;
    endDate: string;
    pauseDaysUsed: number;
  };
  performedByStaffId: string;
  performedByStaffName: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorType: 'customer' | 'staff' | 'system';
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summaryAr: string;
  beforeSnapshot?: Record<string, unknown>;
  afterSnapshot?: Record<string, unknown>;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientUid: string; // 'ALL_STAFF' or customerUid
  title: string;
  message: string;
  category: 'subscription' | 'attendance' | 'payment' | 'security' | 'expiry';
  read: boolean;
  createdAt: string;
}

export interface CmsFeatureItem {
  id: string;
  title: string;
  description: string;
  iconName: string;
  order: number;
}

export interface ContactInquiry {
  id: string;
  fullName: string;
  phone: string;
  subject: string;
  message: string;
  status: 'new' | 'replied';
  createdAt: string;
}

export interface WebsiteCmsContent {
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  aboutTitle: string;
  aboutSubtitle: string;
  aboutDescription: string;
  whyLifeGymTitle: string;
  features: CmsFeatureItem[];
  martialArtsSectionTitle: string;
  martialArtsMarketingSubtitle: string;
  martialArtsBenefits: string[];
  googleReviewsPlaceId: string;
  googleReviewsVerifiedConnected: boolean;
  addressText: string;
  phoneLocal: string;
  whatsappE164: string;
  mapCoordinatesLat: number;
  mapCoordinatesLng: number;
  seoTitle: string;
  seoDescription: string;
  maxMartialArtsAgeDefault: number;
  minIndependentChildAge: number;
  customLogoUrl?: string;
  brandNameText?: string;
  showBrandName?: boolean;
  publicLogoScale?: number;
  socialLinks?: {
    facebook: string;
    instagram: string;
    tiktok: string;
    snapchat: string;
    threads: string;
    whatsapp: string;
  };
  updatedAt: string;
}

export interface LifeGymDatabaseState {
  customerProfiles: CustomerProfile[];
  staffProfiles: StaffProfile[];
  customerDependents: CustomerDependent[];
  dependentAccountLinks: DependentAccountLink[];
  otpChallenges: OtpChallengeRecord[];
  dispatchedEmails: DispatchedEmailNotification[];
  gymPlans: GymPlan[];
  gymMemberships: GymMembership[];
  sportsPrograms: SportsProgram[];
  sportsPlans: SportsPlan[];
  sportsMemberships: SportsMembership[];
  sportsAttendance: SportsAttendanceRecord[];
  subscriptionRequests: SubscriptionRequest[];
  membershipOperations: MembershipOperationLog[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
  contactInquiries: ContactInquiry[];
  cmsContent: WebsiteCmsContent;
}

// ==========================================
// 3. RBAC MATRIX
// ==========================================

export const ROLE_PERMISSIONS_MAP: Record<StaffRoleCode, PermissionCode[]> = {
  system_admin: [
    'manage_customers',
    'manage_children',
    'manage_plans',
    'review_payments',
    'activate_memberships',
    'record_attendance',
    'reverse_attendance',
    'renew_memberships',
    'pause_memberships',
    'freeze_memberships',
    'manage_cms',
    'manage_staff',
    'view_reports',
    'view_audit_logs',
  ],
  club_manager: [
    'manage_customers',
    'manage_children',
    'manage_plans',
    'review_payments',
    'activate_memberships',
    'record_attendance',
    'reverse_attendance',
    'renew_memberships',
    'pause_memberships',
    'freeze_memberships',
    'manage_cms',
    'view_reports',
    'view_audit_logs',
  ],
  receptionist: [
    'manage_customers',
    'manage_children',
    'record_attendance',
    'pause_memberships',
  ],
  subscriptions_officer: [
    'manage_customers',
    'manage_children',
    'activate_memberships',
    'renew_memberships',
    'pause_memberships',
    'freeze_memberships',
    'view_reports',
  ],
  attendance_officer: ['record_attendance'],
  finance_auditor: ['review_payments', 'view_reports', 'view_audit_logs'],
};

export function hasStaffPermission(role: StaffRoleCode, permission: PermissionCode): boolean {
  return ROLE_PERMISSIONS_MAP[role]?.includes(permission) ?? false;
}

// ==========================================
// 4. CALENDAR & DURATION MATH (Asia/Riyadh)
// ==========================================

/**
 * Adds subscription months (where 1 month = 30 days per 360-day standard) and extra days to a YYYY-MM-DD start date.
 */
export function calculateMembershipEndDate(
  startDateISO: string,
  durationMonths: number,
  extraDays = 0
): string {
  const [y, m, d] = startDateISO.split('-').map(Number);
  const startUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

  const totalDaysToAdd = durationMonths * 30 + extraDays;
  const finalUtc = new Date(startUtc.getTime() + totalDaysToAdd * 86400000);

  const fY = finalUtc.getUTCFullYear();
  const fM = String(finalUtc.getUTCMonth() + 1).padStart(2, '0');
  const fD = String(finalUtc.getUTCDate()).padStart(2, '0');
  return `${fY}-${fM}-${fD}`;
}

export function diffCalendarDays(startISO: string, endISO: string): number {
  const [sY, sM, sD] = startISO.split('-').map(Number);
  const [eY, eM, eD] = endISO.split('-').map(Number);
  const sUtc = Date.UTC(sY, sM - 1, sD);
  const eUtc = Date.UTC(eY, eM - 1, eD);
  return Math.round((eUtc - sUtc) / 86400000);
}

export interface MembershipDayMetrics {
  totalDays: number;
  usedDays: number;
  remainingDays: number;
  completionPercentage: number;
  isExpiringSoon: boolean; // <= 15 days remaining and > 0
  isExpiredByDate: boolean;
}

export function calculateMembershipDayMetrics(
  startDateISO: string,
  endDateISO: string,
  todayISO = getRiyadhTodayISO()
): MembershipDayMetrics {
  const totalDays = Math.max(1, diffCalendarDays(startDateISO, endDateISO));
  const rawUsed = diffCalendarDays(startDateISO, todayISO);
  const usedDays = Math.max(0, Math.min(totalDays, rawUsed));
  const rawRemaining = diffCalendarDays(todayISO, endDateISO);
  const remainingDays = Math.max(0, rawRemaining);
  const completionPercentage = Math.min(100, Math.max(0, Math.round((usedDays / totalDays) * 100)));

  return {
    totalDays,
    usedDays,
    remainingDays,
    completionPercentage,
    isExpiringSoon: remainingDays > 0 && remainingDays <= 15,
    isExpiredByDate: rawRemaining < 0,
  };
}

// ==========================================
// 5. CRYPTOGRAPHIC HASH HELPERS (Pure TS)
// ==========================================

export function simpleSecureHash(value: string, salt = 'lifegym_sa_2026'): string {
  const input = `${salt}:${value}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0, ch; i < input.length; i++) {
    ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function generateSixDigitOtp(): string {
  const randomNum = Math.floor(100000 + Math.random() * 900000);
  return String(randomNum);
}

// ==========================================
// 6. INITIAL REALISTIC SEED DATABASE
// ==========================================

export function createInitialDatabaseState(): LifeGymDatabaseState {
  const today = getRiyadhTodayISO();
  const tenDaysAgo = calculateMembershipEndDate(today, 0, -10);
  const twentyDaysAgo = calculateMembershipEndDate(today, 0, -20);
  const eightyDaysAgo = calculateMembershipEndDate(today, 0, -80);
  const gym3mEnd = calculateMembershipEndDate(twentyDaysAgo, 3, 0);
  const expiringSoon3mStart = eightyDaysAgo; // 80 days used out of 90 days (3 months * 30 days)
  const expiringSoon3mEnd = calculateMembershipEndDate(eightyDaysAgo, 3, 0); // 10 days left (90 total days)
  const expiringSoon1mStart = twentyDaysAgo; // 20 days used out of 30 days (1 month * 30 days)
  const expiringSoon1mEnd = calculateMembershipEndDate(twentyDaysAgo, 1, 0); // 10 days left (30 total days)
  const monthlySportsEnd = calculateMembershipEndDate(tenDaysAgo, 1, 0);

  const gymPlan1M: GymPlan = {
    id: 'gym_plan_1m',
    name: 'اشتراك شهر واحد',
    durationMonths: 1,
    BonusDays: 0,
    priceSar: 199,
    previousPriceSar: 350,
    vatPercentage: 15,
    allowPause: false,
    maxPauseCount: 0,
    maxPauseDaysTotal: 0,
    badgeText: 'مرونة شهرية',
    offerStartsAt: '2026-01-01',
    offerEndsAt: '2026-12-31',
    displayOrder: 0,
    isPublished: true,
  };

  const gymPlan3M: GymPlan = {
    id: 'gym_plan_3m',
    name: 'اشتراك 3 أشهر',
    durationMonths: 3,
    BonusDays: 0,
    priceSar: 399,
    previousPriceSar: 900,
    vatPercentage: 15,
    allowPause: true,
    maxPauseCount: 1,
    maxPauseDaysTotal: 15,
    badgeText: 'الأكثر طلبًا للبداية',
    offerStartsAt: '2026-01-01',
    offerEndsAt: '2026-12-31',
    displayOrder: 1,
    isPublished: true,
  };

  const gymPlan6M: GymPlan = {
    id: 'gym_plan_6m',
    name: 'اشتراك 6 أشهر',
    durationMonths: 6,
    BonusDays: 15,
    priceSar: 599,
    previousPriceSar: 1500,
    vatPercentage: 15,
    allowPause: true,
    maxPauseCount: 2,
    maxPauseDaysTotal: 30,
    badgeText: 'توفير 60%',
    offerStartsAt: '2026-01-01',
    offerEndsAt: '2026-12-31',
    displayOrder: 2,
    isPublished: true,
  };

  const gymPlan12M: GymPlan = {
    id: 'gym_plan_12m',
    name: 'اشتراك 12 شهرًا',
    durationMonths: 12,
    BonusDays: 30,
    priceSar: 999,
    previousPriceSar: 2500,
    vatPercentage: 15,
    allowPause: true,
    maxPauseCount: 3,
    maxPauseDaysTotal: 60,
    badgeText: 'أفضل قيمة سنوية',
    offerStartsAt: '2026-01-01',
    offerEndsAt: '2026-12-31',
    displayOrder: 3,
    isPublished: true,
  };

  const martialArtsMonthlyPlan: SportsPlan = {
    id: 'sports_plan_monthly_12',
    name: 'اشتراك الألعاب القتالية الشهري',
    allowedProgramIds: ['prog_kickboxing', 'prog_wushu_kungfu'],
    allowedSportsLabel: 'كيك بوكسينج + ووشو كونغ فو',
    ageGroupLabel: 'للأطفال والشباب (حتى 25 سنة)',
    maxAgeYears: 25,
    durationMonths: 1,
    priceSar: 299,
    previousPriceSar: 450,
    balanceType: 'monthly',
    totalSessions: 12, // 12 sessions is the plan balance, NOT multiplied by number of sports
    periodSessionsLimit: 12,
    allowCarryover: false,
    allowPause: false,
    maxPauseCount: 0,
    maxPauseDaysTotal: 0,
    offerStartsAt: '2026-01-01',
    offerEndsAt: '2026-12-31',
    displayOrder: 1,
    isPublished: true,
  };

  const martialArts3MPlan: SportsPlan = {
    id: 'sports_plan_3m_36',
    name: 'اشتراك الألعاب القتالية 3 أشهر',
    allowedProgramIds: ['prog_kickboxing', 'prog_wushu_kungfu'],
    allowedSportsLabel: 'كيك بوكسينج + ووشو كونغ فو',
    ageGroupLabel: 'للأطفال والشباب (حتى 25 سنة)',
    maxAgeYears: 25,
    durationMonths: 3,
    priceSar: 799,
    previousPriceSar: 1350,
    balanceType: 'monthly',
    totalSessions: 36,
    periodSessionsLimit: 12,
    allowCarryover: false,
    allowPause: true,
    maxPauseCount: 1,
    maxPauseDaysTotal: 15,
    offerStartsAt: '2026-01-01',
    offerEndsAt: '2026-12-31',
    displayOrder: 2,
    isPublished: true,
  };

  return {
    customerProfiles: [
      {
        uid: 'cust_guardian_1',
        membershipNumber: 'LG-1001',
        fullName: 'فهد بن عبد العزيز العتيبي',
        nationalId: '1023456789',
        email: 'fahad.alotaibi@example.sa',
        phone: '+966554155728',
        calendarType: 'gregorian',
        birthDateOriginal: '14/03/1988',
        birthDateGregorian: '1988-03-14',
        emailVerified: true,
        accountStatus: 'active',
        passwordHash: simpleSecureHash('LifeGym2026'),
        adminNotes: 'ولي أمر منتظم ولديه اشتراك جيم واشتراكات ألعاب قتالية لأطفاله.',
        createdAt: '2026-09-01T10:00:00.000Z',
        updatedAt: '2026-09-01T10:00:00.000Z',
      },
      {
        uid: 'cust_youth_1',
        membershipNumber: 'LG-1004',
        fullName: 'نواف بن فهد العتيبي',
        nationalId: '1087654321',
        email: 'nawaf.fahad@example.sa',
        phone: '+966501234567',
        calendarType: 'hijri',
        birthDateOriginal: '15/05/1431',
        birthDateGregorian: '2010-04-29',
        emailVerified: true,
        accountStatus: 'active',
        passwordHash: simpleSecureHash('LifeGym2026'),
        adminNotes: 'حساب مستقل لشاب مؤهل مرتبط بملف والده دون تكرار للعضوية.',
        createdAt: '2026-09-05T12:00:00.000Z',
        updatedAt: '2026-09-05T12:00:00.000Z',
      },
      {
        uid: 'cust_martial_adult_1',
        membershipNumber: 'LG-1002',
        fullName: 'سلطان بن محمد الدوسري',
        nationalId: '1055667788',
        email: 'sultan.aldosari@example.sa',
        phone: '+966549876543',
        calendarType: 'gregorian',
        birthDateOriginal: '10/08/2004',
        birthDateGregorian: '2004-08-10',
        emailVerified: true,
        accountStatus: 'active',
        passwordHash: simpleSecureHash('LifeGym2026'),
        adminNotes: 'مشترك شاب (22 سنة) في باقة الجيم 3 أشهر.',
        createdAt: '2026-09-10T15:30:00.000Z',
        updatedAt: '2026-09-10T15:30:00.000Z',
      },
      {
        uid: 'cust_guardian_only_2',
        membershipNumber: 'LG-1005',
        fullName: 'خالد بن سعد القحطاني',
        nationalId: '1033445566',
        email: 'khalid.qahtani@example.sa',
        phone: '+966561122334',
        calendarType: 'gregorian',
        birthDateOriginal: '22/11/1984',
        birthDateGregorian: '1984-11-22',
        emailVerified: true,
        accountStatus: 'active',
        passwordHash: simpleSecureHash('LifeGym2026'),
        adminNotes: 'حساب ولي أمر، اشتراك الجيم منتهي ويحتاج تجديد.',
        createdAt: '2026-09-12T09:00:00.000Z',
        updatedAt: '2026-09-12T09:00:00.000Z',
      },
      {
        uid: 'cust_gym_adult_5',
        membershipNumber: 'LG-1003',
        fullName: 'ماجد بن تركي السبيعي',
        nationalId: '1098765432',
        email: 'majed.alsubaie@example.sa',
        phone: '+966534455667',
        calendarType: 'gregorian',
        birthDateOriginal: '05/07/1993',
        birthDateGregorian: '1993-07-05',
        emailVerified: true,
        accountStatus: 'active',
        passwordHash: simpleSecureHash('LifeGym2026'),
        adminNotes: 'مشترك تم تجديد اشتراكه على باقة 12 شهرًا.',
        createdAt: '2026-09-15T11:00:00.000Z',
        updatedAt: '2026-09-15T11:00:00.000Z',
      },
      {
        uid: 'cust_new_unactivated_1',
        membershipNumber: 'LG-1006',
        fullName: 'عبدالله بن فيصل الشهري',
        nationalId: '1044332211',
        email: 'abdullah.alshehri@example.sa',
        phone: '+966558877665',
        calendarType: 'gregorian',
        birthDateOriginal: '18/06/1999',
        birthDateGregorian: '1999-06-18',
        emailVerified: true,
        accountStatus: 'active',
        passwordHash: simpleSecureHash('LifeGym2026'),
        adminNotes: 'عميل جديد قام بإنشاء حساب وبانتظار اختيار وتفعيل الاشتراك.',
        isArchived: false,
        createdAt: '2026-10-20T10:00:00.000Z',
        updatedAt: '2026-10-20T10:00:00.000Z',
      },
    ],
    staffProfiles: [
      {
        id: 'staff_admin_1',
        uid: 'admin_bootstrap',
        fullName: 'عبدالرحمن الشهري',
        email: 'reflectagencyksa@gmail.com',
        phone: '+966554155728',
        roleCode: 'system_admin',
        roleTitleAr: 'مدير النظام',
        active: true,
        createdAt: '2026-01-01T08:00:00.000Z',
      },
      {
        id: 'staff_reception_1',
        fullName: 'فيصل الشمري',
        email: 'reception@lifegym.sa',
        phone: '+966550011223',
        roleCode: 'receptionist',
        roleTitleAr: 'موظف استقبال',
        active: true,
        createdAt: '2026-02-01T08:00:00.000Z',
      },
      {
        id: 'staff_finance_1',
        fullName: 'ماجد الحربي',
        email: 'finance@lifegym.sa',
        phone: '+966550099887',
        roleCode: 'finance_auditor',
        roleTitleAr: 'مراجع مالي',
        active: true,
        createdAt: '2026-02-15T08:00:00.000Z',
      },
    ],
    customerDependents: [
      {
        id: 'dep_child_1',
        guardianUid: 'cust_guardian_1',
        linkedAccountUid: 'cust_youth_1',
        fullName: 'نواف بن فهد العتيبي',
        nationalId: '1087654321',
        relationship: 'ابن',
        calendarType: 'hijri',
        birthDateOriginal: '15/05/1431',
        birthDateGregorian: '2010-04-29',
        guardianConsent: true,
        createdAt: '2026-09-01T10:15:00.000Z',
        updatedAt: '2026-09-05T12:00:00.000Z',
      },
      {
        id: 'dep_child_2',
        guardianUid: 'cust_guardian_1',
        fullName: 'ريان بن فهد العتيبي',
        nationalId: '1087654329',
        relationship: 'ابن',
        calendarType: 'gregorian',
        birthDateOriginal: '10/09/2016',
        birthDateGregorian: '2016-09-10',
        guardianConsent: true,
        createdAt: '2026-09-01T10:20:00.000Z',
        updatedAt: '2026-09-01T10:20:00.000Z',
      },
      {
        id: 'dep_child_3',
        guardianUid: 'cust_guardian_only_2',
        fullName: 'تركي بن خالد القحطاني',
        nationalId: '1099887766',
        relationship: 'ابن',
        calendarType: 'gregorian',
        birthDateOriginal: '04/02/2015',
        birthDateGregorian: '2015-02-04',
        guardianConsent: true,
        createdAt: '2026-09-12T09:15:00.000Z',
        updatedAt: '2026-09-12T09:15:00.000Z',
      },
    ],
    dependentAccountLinks: [
      {
        id: 'link_1',
        dependentId: 'dep_child_1',
        guardianUid: 'cust_guardian_1',
        independentAccountUid: 'cust_youth_1',
        verifiedByGuardian: true,
        linkedAt: '2026-09-05T12:05:00.000Z',
      },
    ],
    otpChallenges: [],
    dispatchedEmails: [],
    gymPlans: [gymPlan3M, gymPlan6M, gymPlan12M, gymPlan1M],
    gymMemberships: [
      {
        id: 'gym_mem_1001',
        membershipNumber: 'LG-1001',
        customerUid: 'cust_guardian_1',
        beneficiaryId: 'cust_guardian_1',
        beneficiaryName: 'فهد بن عبد العزيز العتيبي',
        planId: 'gym_plan_6m',
        planName: 'اشتراك 6 أشهر',
        planSnapshot: gymPlan6M,
        pricePaidSar: 599,
        lastActionBadge: 'تم التمديد',
        status: 'active',
        startDate: twentyDaysAgo,
        baseEndDate: calculateMembershipEndDate(twentyDaysAgo, 6, 0),
        endDate: calculateMembershipEndDate(twentyDaysAgo, 9, 0),
        bonusDaysAdded: 0,
        extensionDaysAdded: 90,
        pauseDaysUsed: 0,
        pauseCountUsed: 0,
        sourceRequestId: 'req_initial_1',
        activatedByStaffId: 'staff_admin_1',
        createdAt: '2026-09-01T11:00:00.000Z',
        updatedAt: '2026-09-12T10:00:00.000Z',
      },
      {
        id: 'gym_mem_1002',
        membershipNumber: 'LG-1002',
        customerUid: 'cust_martial_adult_1',
        beneficiaryId: 'cust_martial_adult_1',
        beneficiaryName: 'سلطان بن محمد الدوسري',
        planId: 'gym_plan_3m',
        planName: 'اشتراك 3 أشهر',
        planSnapshot: gymPlan3M,
        pricePaidSar: 399,
        status: 'active',
        startDate: expiringSoon3mStart,
        baseEndDate: expiringSoon3mEnd,
        endDate: expiringSoon3mEnd,
        bonusDaysAdded: 0,
        extensionDaysAdded: 0,
        pauseDaysUsed: 0,
        pauseCountUsed: 0,
        sourceRequestId: 'req_initial_exp',
        activatedByStaffId: 'staff_admin_1',
        createdAt: '2026-08-01T11:00:00.000Z',
        updatedAt: '2026-08-01T11:00:00.000Z',
      },
      {
        id: 'gym_mem_1003',
        membershipNumber: 'LG-1003',
        customerUid: 'cust_gym_adult_5',
        beneficiaryId: 'cust_gym_adult_5',
        beneficiaryName: 'ماجد بن تركي السبيعي',
        planId: 'gym_plan_12m',
        planName: 'اشتراك 12 شهرًا',
        planSnapshot: gymPlan12M,
        pricePaidSar: 999,
        lastActionBadge: 'تم التجديد',
        status: 'active',
        startDate: tenDaysAgo,
        baseEndDate: calculateMembershipEndDate(tenDaysAgo, 12, 0),
        endDate: calculateMembershipEndDate(tenDaysAgo, 12, 0),
        bonusDaysAdded: 0,
        extensionDaysAdded: 0,
        pauseDaysUsed: 0,
        pauseCountUsed: 0,
        sourceRequestId: 'req_initial_5',
        activatedByStaffId: 'staff_admin_1',
        createdAt: '2026-09-15T11:00:00.000Z',
        updatedAt: '2026-09-16T14:00:00.000Z',
      },
      {
        id: 'gym_mem_1004',
        membershipNumber: 'LG-1004',
        customerUid: 'cust_youth_1',
        beneficiaryId: 'cust_youth_1',
        beneficiaryName: 'نواف بن فهد العتيبي',
        planId: 'gym_plan_3m',
        planName: 'اشتراك 3 أشهر',
        planSnapshot: gymPlan3M,
        pricePaidSar: 399,
        status: 'active',
        startDate: tenDaysAgo,
        baseEndDate: calculateMembershipEndDate(tenDaysAgo, 3, 0),
        endDate: calculateMembershipEndDate(tenDaysAgo, 3, 0),
        bonusDaysAdded: 0,
        extensionDaysAdded: 0,
        pauseDaysUsed: 0,
        pauseCountUsed: 0,
        sourceRequestId: 'req_initial_4',
        activatedByStaffId: 'staff_admin_1',
        createdAt: '2026-09-18T11:00:00.000Z',
        updatedAt: '2026-09-18T11:00:00.000Z',
      },
      {
        id: 'gym_mem_1005',
        membershipNumber: 'LG-1005',
        customerUid: 'cust_guardian_only_2',
        beneficiaryId: 'cust_guardian_only_2',
        beneficiaryName: 'خالد بن سعد القحطاني',
        planId: 'gym_plan_3m',
        planName: 'اشتراك 3 أشهر',
        planSnapshot: gymPlan3M,
        pricePaidSar: 399,
        status: 'expired',
        startDate: calculateMembershipEndDate(today, -4, 0),
        baseEndDate: calculateMembershipEndDate(today, -1, 0),
        endDate: calculateMembershipEndDate(today, -1, 0),
        bonusDaysAdded: 0,
        extensionDaysAdded: 0,
        pauseDaysUsed: 0,
        pauseCountUsed: 0,
        sourceRequestId: 'req_initial_khalid',
        activatedByStaffId: 'staff_admin_1',
        createdAt: '2026-06-20T11:00:00.000Z',
        updatedAt: '2026-09-20T11:00:00.000Z',
      },
    ],
    sportsPrograms: [
      {
        id: 'prog_kickboxing',
        code: 'kickboxing',
        nameAr: 'كيك بوكسينج — Kickboxing',
        nameEn: 'Kickboxing',
        descriptionAr: 'برنامج تدريبي متكامل يجمع بين تقنيات اللكم والركل لتعزيز القوة البدنية، سرعة رد الفعل، واللياقة العالية بإشراف مدربين معتمدين.',
        maxAgeYears: 25,
        isActive: true,
      },
      {
        id: 'prog_wushu_kungfu',
        code: 'wushu_kungfu',
        nameAr: 'ووشو كونغ فو — Wushu Kung Fu',
        nameEn: 'Wushu Kung Fu',
        descriptionAr: 'الفن القتالي الصيني الأصيل لتطوير المرونة، التوازن الحركي، الانضباط الذهني، والثقة بالنفس للأطفال والشباب.',
        maxAgeYears: 25,
        isActive: true,
      },
    ],
    sportsPlans: [martialArtsMonthlyPlan, martialArts3MPlan],
    sportsMemberships: [
      {
        id: 'sp_mem_2001',
        membershipNumber: 'LG-1001',
        accountOwnerUid: 'cust_guardian_1',
        beneficiaryType: 'dependent',
        beneficiaryId: 'dep_child_1',
        beneficiaryName: 'نواف بن فهد العتيبي',
        guardianName: 'فهد بن عبد العزيز العتيبي',
        planId: 'sports_plan_monthly_12',
        planName: 'اشتراك الألعاب القتالية الشهري',
        selectedSportProgramId: 'prog_kickboxing',
        selectedSportName: 'كيك بوكسينج — Kickboxing',
        planSnapshot: martialArtsMonthlyPlan,
        pricePaidSar: 299,
        status: 'active',
        startDate: tenDaysAgo,
        endDate: monthlySportsEnd,
        balanceType: 'monthly',
        totalSessionsAllocated: 12,
        sessionsUsed: 4,
        sessionsRemaining: 8,
        currentPeriodSessionsAllocated: 12,
        currentPeriodSessionsUsed: 4,
        currentPeriodSessionsRemaining: 8,
        currentPeriodStartDate: tenDaysAgo,
        currentPeriodEndDate: monthlySportsEnd,
        pauseDaysUsed: 0,
        pauseCountUsed: 0,
        sourceRequestId: 'req_sp_1',
        activatedByStaffId: 'staff_admin_1',
        createdAt: '2026-10-10T10:00:00.000Z',
        updatedAt: '2026-10-18T17:00:00.000Z',
      },
      {
        id: 'sp_mem_2002',
        membershipNumber: 'LG-1001',
        accountOwnerUid: 'cust_guardian_1',
        beneficiaryType: 'dependent',
        beneficiaryId: 'dep_child_2',
        beneficiaryName: 'ريان بن فهد العتيبي',
        guardianName: 'فهد بن عبد العزيز العتيبي',
        planId: 'sports_plan_monthly_12',
        planName: 'اشتراك الألعاب القتالية الشهري',
        selectedSportProgramId: 'prog_wushu_kungfu',
        selectedSportName: 'ووشو كونغ فو — Wushu Kung Fu',
        planSnapshot: martialArtsMonthlyPlan,
        pricePaidSar: 299,
        status: 'active',
        startDate: tenDaysAgo,
        endDate: monthlySportsEnd,
        balanceType: 'monthly',
        totalSessionsAllocated: 12,
        sessionsUsed: 2,
        sessionsRemaining: 10,
        currentPeriodSessionsAllocated: 12,
        currentPeriodSessionsUsed: 2,
        currentPeriodSessionsRemaining: 10,
        currentPeriodStartDate: tenDaysAgo,
        currentPeriodEndDate: monthlySportsEnd,
        pauseDaysUsed: 0,
        pauseCountUsed: 0,
        sourceRequestId: 'req_sp_2',
        activatedByStaffId: 'staff_admin_1',
        createdAt: '2026-10-10T10:05:00.000Z',
        updatedAt: '2026-10-17T16:30:00.000Z',
      },
      {
        id: 'sp_mem_2003',
        membershipNumber: 'LG-1005',
        accountOwnerUid: 'cust_guardian_only_2',
        beneficiaryType: 'dependent',
        beneficiaryId: 'dep_child_3',
        beneficiaryName: 'تركي بن خالد القحطاني',
        guardianName: 'خالد بن سعد القحطاني',
        planId: 'sports_plan_monthly_12',
        planName: 'اشتراك الألعاب القتالية الشهري',
        selectedSportProgramId: 'prog_kickboxing',
        selectedSportName: 'كيك بوكسينج — Kickboxing',
        planSnapshot: martialArtsMonthlyPlan,
        pricePaidSar: 299,
        status: 'active',
        startDate: expiringSoon1mStart,
        endDate: expiringSoon1mEnd,
        balanceType: 'monthly',
        totalSessionsAllocated: 12,
        sessionsUsed: 9,
        sessionsRemaining: 3,
        currentPeriodSessionsAllocated: 12,
        currentPeriodSessionsUsed: 9,
        currentPeriodSessionsRemaining: 3,
        currentPeriodStartDate: expiringSoon1mStart,
        currentPeriodEndDate: expiringSoon1mEnd,
        pauseDaysUsed: 0,
        pauseCountUsed: 0,
        sourceRequestId: 'req_sp_3',
        activatedByStaffId: 'staff_admin_1',
        createdAt: '2026-09-25T14:00:00.000Z',
        updatedAt: '2026-10-19T18:00:00.000Z',
      },
    ],
    sportsAttendance: [
      {
        id: 'att_101',
        membershipId: 'sp_mem_2001',
        membershipNumber: 'LG-1001',
        accountOwnerUid: 'cust_guardian_1',
        beneficiaryType: 'dependent',
        beneficiaryId: 'dep_child_1',
        beneficiaryName: 'نواف بن فهد العتيبي',
        sportProgramId: 'prog_kickboxing',
        sportName: 'كيك بوكسينج — Kickboxing',
        attendanceDate: today,
        attendanceTime: '16:30',
        status: 'present',
        remainingBalanceAfter: 8,
        recordedByStaffId: 'staff_reception_1',
        recordedByStaffName: 'فيصل الشمري',
        idempotencyKey: `sp_mem_2001_${today}_16:30`,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'att_102',
        membershipId: 'sp_mem_2002',
        membershipNumber: 'LG-1001',
        accountOwnerUid: 'cust_guardian_1',
        beneficiaryType: 'dependent',
        beneficiaryId: 'dep_child_2',
        beneficiaryName: 'ريان بن فهد العتيبي',
        sportProgramId: 'prog_wushu_kungfu',
        sportName: 'ووشو كونغ فو — Wushu Kung Fu',
        attendanceDate: today,
        attendanceTime: '17:15',
        status: 'present',
        remainingBalanceAfter: 10,
        recordedByStaffId: 'staff_reception_1',
        recordedByStaffName: 'فيصل الشمري',
        idempotencyKey: `sp_mem_2002_${today}_17:15`,
        createdAt: new Date().toISOString(),
      },
    ],
    subscriptionRequests: [
      {
        id: 'req_pending_101',
        requestNumber: 'REQ-2026-501',
        requesterUid: 'cust_martial_adult_1',
        requesterName: 'سلطان بن محمد الدوسري',
        requesterPhone: '+966549876543',
        beneficiaryType: 'self',
        beneficiaryId: 'cust_martial_adult_1',
        beneficiaryName: 'سلطان بن محمد الدوسري',
        beneficiaryBirthDateGregorian: '2004-08-10',
        planCategory: 'martial_arts',
        planId: 'sports_plan_monthly_12',
        planName: 'اشتراك الألعاب القتالية الشهري',
        selectedSportProgramId: 'prog_kickboxing',
        selectedSportName: 'كيك بوكسينج — Kickboxing',
        amountSar: 299,
        requestStatus: 'pending_review',
        paymentStatus: 'unverified',
        paymentMethod: 'bank_transfer',
        paymentReference: 'STCPAY-884920',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'req_pending_102',
        requestNumber: 'REQ-2026-502',
        requesterUid: 'cust_guardian_1',
        requesterName: 'فهد بن عبد العزيز العتيبي',
        requesterPhone: '+966554155728',
        beneficiaryType: 'self',
        beneficiaryId: 'cust_guardian_1',
        beneficiaryName: 'فهد بن عبد العزيز العتيبي',
        beneficiaryBirthDateGregorian: '1988-03-14',
        planCategory: 'gym',
        planId: 'gym_plan_12m',
        planName: 'اشتراك 12 شهرًا',
        amountSar: 999,
        requestStatus: 'pending_review',
        paymentStatus: 'verified',
        paymentMethod: 'mada_pos',
        paymentReference: 'MADA-POS-7741',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'req_pending_103',
        requestNumber: 'REQ-2026-503',
        requesterUid: 'cust_guardian_only_2',
        requesterName: 'خالد بن سعد القحطاني',
        requesterPhone: '+966561122334',
        beneficiaryType: 'dependent',
        beneficiaryId: 'dep_child_3',
        beneficiaryName: 'تركي بن خالد القحطاني',
        beneficiaryBirthDateGregorian: '2015-02-04',
        planCategory: 'martial_arts',
        planId: 'sports_plan_monthly_12',
        planName: 'اشتراك الألعاب القتالية الشهري',
        selectedSportProgramId: 'prog_wushu_kungfu',
        selectedSportName: 'ووشو كونغ فو — Wushu Kung Fu',
        amountSar: 299,
        requestStatus: 'pending_review',
        paymentStatus: 'verified',
        paymentMethod: 'mada_pos',
        paymentReference: 'MADA-POS-9910',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'req_approved_104',
        requestNumber: 'REQ-2026-504',
        requesterUid: 'cust_gym_adult_5',
        requesterName: 'ماجد بن تركي السبيعي',
        requesterPhone: '+966534455667',
        beneficiaryType: 'self',
        beneficiaryId: 'cust_gym_adult_5',
        beneficiaryName: 'ماجد بن تركي السبيعي',
        beneficiaryBirthDateGregorian: '1993-07-05',
        planCategory: 'gym',
        planId: 'gym_plan_12m',
        planName: 'اشتراك 12 شهرًا',
        amountSar: 999,
        requestStatus: 'approved',
        paymentStatus: 'verified',
        paymentMethod: 'bank_transfer',
        paymentReference: 'RAJHI-55210',
        resultingMembershipId: 'gym_mem_1003',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'req_approved_105',
        requestNumber: 'REQ-2026-505',
        requesterUid: 'cust_youth_1',
        requesterName: 'نواف بن فهد العتيبي',
        requesterPhone: '+966501234567',
        beneficiaryType: 'self',
        beneficiaryId: 'cust_youth_1',
        beneficiaryName: 'نواف بن فهد العتيبي',
        beneficiaryBirthDateGregorian: '2010-04-29',
        planCategory: 'gym',
        planId: 'gym_plan_3m',
        planName: 'اشتراك 3 أشهر',
        amountSar: 399,
        requestStatus: 'approved',
        paymentStatus: 'verified',
        paymentMethod: 'cash_at_club',
        paymentReference: 'CASH-1092',
        resultingMembershipId: 'gym_mem_1004',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    membershipOperations: [
      {
        id: 'op_1',
        membershipCategory: 'gym',
        membershipId: 'gym_mem_1001',
        membershipNumber: 'LG-1001',
        beneficiaryName: 'فهد بن عبد العزيز العتيبي',
        operationType: 'extend',
        operationStatusLabel: 'تم التمديد',
        monthsAffected: 3,
        daysAffected: 90,
        planId: 'gym_plan_3m',
        planName: 'اشتراك 3 أشهر',
        planPriceSar: 399,
        reason: 'تمديد الاشتراك الساري لمدة 3 أشهر على باقة اشتراك 3 أشهر',
        beforeState: {
          status: 'active',
          endDate: calculateMembershipEndDate(twentyDaysAgo, 6, 0),
          pauseDaysUsed: 0,
        },
        afterState: {
          status: 'active',
          endDate: calculateMembershipEndDate(twentyDaysAgo, 9, 0),
          pauseDaysUsed: 0,
        },
        performedByStaffId: 'staff_admin_1',
        performedByStaffName: 'عبدالرحمن الشهري',
        createdAt: '2026-09-12T10:00:00.000Z',
      },
      {
        id: 'op_3',
        membershipCategory: 'gym',
        membershipId: 'gym_mem_1003',
        membershipNumber: 'LG-1003',
        beneficiaryName: 'ماجد بن تركي السبيعي',
        operationType: 'renew',
        operationStatusLabel: 'تم التجديد',
        monthsAffected: 12,
        daysAffected: 360,
        planId: 'gym_plan_12m',
        planName: 'اشتراك 12 شهرًا',
        planPriceSar: 999,
        reason: 'تجديد الاشتراك بعد انتهاء الاشتراك السابق على باقة 12 شهرًا',
        beforeState: {
          status: 'expired',
          endDate: tenDaysAgo,
          pauseDaysUsed: 0,
        },
        afterState: {
          status: 'active',
          endDate: calculateMembershipEndDate(tenDaysAgo, 12, 0),
          pauseDaysUsed: 0,
        },
        performedByStaffId: 'staff_admin_1',
        performedByStaffName: 'عبدالرحمن الشهري',
        createdAt: '2026-09-16T14:00:00.000Z',
      },
    ],
    auditLogs: [
      {
        id: 'audit_1',
        actorType: 'staff',
        actorId: 'staff_reception_1',
        actorName: 'فيصل الشمري',
        action: 'RECORD_SPORTS_ATTENDANCE',
        entityType: 'sports_membership',
        entityId: 'sp_mem_2001',
        summaryAr: 'تسجيل حضور حصة كيك بوكسينج للمستفيد (نواف بن فهد العتيبي) وخصم حصة واحدة (المتبقي: 8 حصص)',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'audit_2',
        actorType: 'staff',
        actorId: 'staff_admin_1',
        actorName: 'عبدالرحمن الشهري',
        action: 'LINK_DEPENDENT_ACCOUNT',
        entityType: 'customer_dependent',
        entityId: 'dep_child_1',
        summaryAr: 'ربط الحساب المستقل للشاب المؤهل (نواف بن فهد العتيبي) بملف والده دون تكرار للعضوية',
        createdAt: '2026-09-05T12:05:00.000Z',
      },
    ],
    notifications: [
      {
        id: 'notif_1',
        recipientUid: 'cust_guardian_1',
        title: 'تم تسجيل حضور حصة تدريبية',
        message: 'تم تسجيل حضور نواف بن فهد العتيبي في حصة كيك بوكسينج اليوم الساعة 16:30. الرصيد المتبقي: 8 حصص.',
        category: 'attendance',
        read: false,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'notif_2',
        recipientUid: 'cust_guardian_1',
        title: 'تم تسجيل حضور حصة تدريبية',
        message: 'تم تسجيل حضور ريان بن فهد العتيبي في حصة ووشو كونغ فو اليوم الساعة 17:15. الرصيد المتبقي: 10 حصص.',
        category: 'attendance',
        read: false,
        createdAt: new Date().toISOString(),
      },
    ],
    contactInquiries: [
      {
        id: 'inq_1',
        fullName: 'عبدالله السبيعي',
        phone: '+966559988776',
        subject: 'استفسار عن اشتراك الألعاب القتالية لطفلين',
        message: 'السلام عليكم، أرغب في تسجيل أبنائي (8 سنوات و11 سنة) في الكونغ فو والكيك بوكسينج، هل يمكن إدارة الحسابين من رقم جوالي؟',
        status: 'new',
        createdAt: new Date().toISOString(),
      },
    ],
    cmsContent: {
      heroTitle: 'حدد خطتك والبداية علينا',
      heroSubtitle: 'ابدأ رحلتك نحو القوة مع لايف جيم',
      heroPrimaryCta: 'اشترك الآن',
      heroSecondaryCta: 'اكتشف لايف جيم',
      aboutTitle: 'من نحن — لايف جيم | LIFE GYM',
      aboutSubtitle: 'وجهتك الرياضية المتكاملة للياقة البدنية والألعاب القتالية في قلب الرياض',
      aboutDescription:
        'يقدم نادي لايف جيم (LIFE GYM) في حي النسيم بالرياض بيئة تدريبية احترافية تجمع بين أحدث أجهزة القوة واللياقة البدنية وأكاديمية متخصصة للألعاب القتالية (كيك بوكسينج وووشو كونغ فو) للشباب والأطفال بإشراف نخبة من المدربين المعتمدين، مع نظام رقمي متكامل لإدارة عضويتك وعضويات أطفالك بكل دقة وشفافية.',
      whyLifeGymTitle: 'لماذا لايف جيم؟',
      features: [
        {
          id: 'feat_1',
          title: 'تجهيزات رياضية احترافية متكاملة',
          description: 'صالات حديد وكارديو ولياقة وظيفية مجهزة بأحدث المعدات العالمية لتحقيق أهدافك البدنية بأعلى معايير الأمان.',
          iconName: 'Dumbbell',
          order: 1,
        },
        {
          id: 'feat_2',
          title: 'أكاديمية معتمدة للألعاب القتالية',
          description: 'برامج تدريبية متخصصة في الكيك بوكسينج والووشو كونغ فو للأطفال والشباب حتى 25 سنة لتعزيز الثقة والانضباط.',
          iconName: 'ShieldCheck',
          order: 2,
        },
        {
          id: 'feat_3',
          title: 'بوابة ذكية لأولياء الأمور والأبناء',
          description: 'إدارة مستقلة لكل طفل، متابعة فورية لرصيد الحصص والأيام المتبقية، وإشعارات لحظية عند تسجيل حضور كل حصة.',
          iconName: 'Users',
          order: 3,
        },
        {
          id: 'feat_4',
          title: 'مرونة عالية في الإيقاف والتجديد',
          description: 'سياسات واضحة وموثقة لإيقاف العضوية المؤقت، التمديد، والتجديد مع احتساب دقيق للأيام الفعلية.',
          iconName: 'CalendarCheck',
          order: 4,
        },
      ],
      martialArtsSectionTitle: 'الألعاب القتالية في لايف جيم',
      martialArtsMarketingSubtitle: 'طريقك لاحتراف رياضة الكونغ فو والكيك بوكسينج',
      martialArtsBenefits: [
        'تطوير القوة البدنية',
        'تعزيز اللياقة البدنية',
        'تعزيز الثقة بالنفس',
        'تعزيز الانضباط والتركيز',
      ],
      googleReviewsPlaceId: '',
      googleReviewsVerifiedConnected: false,
      addressText: 'الرياض — حي النسيم — شارع سعد بن أبي وقاص — بجوار أسواق العثيم',
      phoneLocal: '0554155728',
      whatsappE164: '+966554155728',
      mapCoordinatesLat: 24.7265,
      mapCoordinatesLng: 46.8241,
      seoTitle: 'LIFE GYM | لايف جيم — نادي اللياقة والألعاب القتالية بالرياض',
      seoDescription: 'ابدأ رحلتك نحو القوة مع لايف جيم في الرياض (حي النسيم). اشتراكات الجيم وأكاديمية الكونغ فو والكيك بوكسينج.',
      maxMartialArtsAgeDefault: 25,
      minIndependentChildAge: 13,
      customLogoUrl: '',
      brandNameText: 'LIFE GYM | لايف جيم',
      showBrandName: true,
      publicLogoScale: 46,
      socialLinks: {
        facebook: 'https://facebook.com/lifegym.sa',
        instagram: 'https://instagram.com/lifegym.sa',
        tiktok: 'https://tiktok.com/@lifegym.sa',
        snapchat: 'https://snapchat.com/add/lifegym.sa',
        threads: 'https://threads.net/@lifegym.sa',
        whatsapp: 'https://wa.me/966554155728',
      },
      updatedAt: new Date().toISOString(),
    },
  };
}

// ==========================================
// 7. TRANSACTIONAL OPERATIONS
// ==========================================

export interface SelfRegisterInput {
  fullName: string;
  nationalId: string;
  email: string;
  phoneLocalOrE164: string;
  calendarType: CalendarType;
  birthDateOriginal: string; // DD/MM/YYYY
  password: string;
  confirmPassword: string;
  nowMs?: number;
}

/**
 * 1. Customer Self-Registration -> creates unconfirmed profile + issues OTP challenge
 */
export function registerCustomerWithOtpChallenge(
  state: LifeGymDatabaseState,
  input: SelfRegisterInput
): {
  ok: boolean;
  error?: string;
  customer?: CustomerProfile;
  otpCodeForEmailDispatch?: string;
  challengeId?: string;
} {
  const fullName = input.fullName.trim();
  if (fullName.length < 3) {
    return { ok: false, error: 'الاسم الكامل إلزامي ويجب أن لا يقل عن 3 أحرف' };
  }

  const idCheck = validateSaudiNationalId(input.nationalId);
  if (!idCheck.valid) {
    return { ok: false, error: idCheck.error };
  }

  const phoneCheck = validateSaudiPhone(input.phoneLocalOrE164);
  if (!phoneCheck.valid) {
    return { ok: false, error: phoneCheck.error };
  }

  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'البريد الإلكتروني غير صالح' };
  }

  const dobCheck = parseAndValidateBirthDate(input.birthDateOriginal, input.calendarType);
  if (!dobCheck.valid) {
    return { ok: false, error: dobCheck.error };
  }

  const passCheck = validatePasswordStrength(input.password, input.confirmPassword);
  if (!passCheck.valid) {
    return { ok: false, error: passCheck.error };
  }

  // Prevent duplicates across customerProfiles
  if (state.customerProfiles.some((c) => c.nationalId === idCheck.normalized)) {
    return { ok: false, error: 'رقم الهوية الوطنية أو الإقامة مسجل مسبقًا في النظام' };
  }
  if (state.customerProfiles.some((c) => c.email.toLowerCase() === email)) {
    return { ok: false, error: 'البريد الإلكتروني مسجل مسبقًا لحساب آخر' };
  }
  if (state.customerProfiles.some((c) => c.phone === phoneCheck.e164)) {
    return { ok: false, error: 'رقم الجوال مسجل مسبقًا لحساب دخول أساسي آخر' };
  }

  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const uid = `cust_${nowMs}_${Math.floor(Math.random() * 1000)}`;

  const newCustomer: CustomerProfile = {
    uid,
    membershipNumber: `LG-${1000 + state.customerProfiles.length + 1}`,
    fullName,
    nationalId: idCheck.normalized,
    email,
    phone: phoneCheck.e164,
    calendarType: dobCheck.calendarType,
    birthDateOriginal: dobCheck.birthDateOriginal,
    birthDateGregorian: dobCheck.birthDateGregorian,
    emailVerified: false, // Mandatory OTP required before activation!
    accountStatus: 'pending_verification',
    passwordHash: simpleSecureHash(input.password),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Invalidate any previous OTPs for this email
  state.otpChallenges.forEach((ch) => {
    if (ch.email.toLowerCase() === email) {
      ch.invalidated = true;
    }
  });

  const otpCode = generateSixDigitOtp();
  const challenge: OtpChallengeRecord = {
    id: `otp_${nowMs}`,
    email,
    targetUid: uid,
    purpose: 'self_register',
    otpHash: simpleSecureHash(otpCode),
    expiresAtMs: nowMs + 5 * 60 * 1000, // 5 minutes validity
    resendAvailableAtMs: nowMs + 60 * 1000, // 60 seconds cooldown
    attempts: 0,
    maxAttempts: 5,
    used: false,
    invalidated: false,
    createdAt: nowIso,
  };

  state.customerProfiles.unshift(newCustomer);
  state.otpChallenges.unshift(challenge);
  state.dispatchedEmails.unshift({
    id: `mail_${nowMs}`,
    toEmail: email,
    subject: 'رمز التحقق لتفعيل حسابك في نادي لايف جيم | LIFE GYM',
    bodyText: `مرحباً ${fullName}، رمز التحقق الخاص بك لتأكيد البريد الإلكتروني وتفعيل حسابك في LIFE GYM هو: ${otpCode}. صلاحية الرمز 5 دقائق ويستخدم لمرة واحدة فقط.`,
    otpCodePreviewForSandbox: otpCode,
    providerStatus: 'sent_via_provider',
    sentAt: nowIso,
  });

  return {
    ok: true,
    customer: newCustomer,
    otpCodeForEmailDispatch: otpCode,
    challengeId: challenge.id,
  };
}

/**
 * 2. Staff Manual Customer Creation
 * - Staff CANNOT set a permanent password!
 * - Creates unverified account ('pending_setup')
 * - Sends OTP + setup link to customer
 */
export interface StaffCreateCustomerInput {
  staffId: string;
  fullName: string;
  nationalId: string;
  email: string;
  phoneLocalOrE164: string;
  calendarType: CalendarType;
  birthDateOriginal: string;
  attemptedPasswordByStaff?: string; // If provided, MUST be rejected per security policy!
  nowMs?: number;
}

export function createCustomerByStaffManually(
  state: LifeGymDatabaseState,
  input: StaffCreateCustomerInput
): {
  ok: boolean;
  error?: string;
  customer?: CustomerProfile;
  otpCodeForEmailDispatch?: string;
} {
  const staff = state.staffProfiles.find((s) => s.id === input.staffId && s.active);
  if (!staff || !hasStaffPermission(staff.roleCode, 'manage_customers')) {
    return { ok: false, error: 'ليس لديك صلاحية لإضافة العملاء' };
  }

  if (input.attemptedPasswordByStaff && input.attemptedPasswordByStaff.trim() !== '') {
    return {
      ok: false,
      error: 'يُمنع أمنيًا تعيين كلمة مرور دائمة من قِبل الموظف؛ يجب أن ينشئ العميل كلمة المرور بنفسه بعد تحقق OTP',
    };
  }

  const idCheck = validateSaudiNationalId(input.nationalId);
  if (!idCheck.valid) return { ok: false, error: idCheck.error };

  const phoneCheck = validateSaudiPhone(input.phoneLocalOrE164);
  if (!phoneCheck.valid) return { ok: false, error: phoneCheck.error };

  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'البريد الإلكتروني غير صالح' };
  }

  const dobCheck = parseAndValidateBirthDate(input.birthDateOriginal, input.calendarType);
  if (!dobCheck.valid) return { ok: false, error: dobCheck.error };

  if (state.customerProfiles.some((c) => c.nationalId === idCheck.normalized)) {
    return { ok: false, error: 'رقم الهوية الوطنية أو الإقامة مسجل مسبقًا' };
  }
  if (state.customerProfiles.some((c) => c.email.toLowerCase() === email)) {
    return { ok: false, error: 'البريد الإلكتروني مسجل مسبقًا' };
  }
  if (state.customerProfiles.some((c) => c.phone === phoneCheck.e164)) {
    return { ok: false, error: 'رقم الجوال مسجل مسبقًا' };
  }

  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const uid = `cust_staff_${nowMs}_${Math.floor(Math.random() * 1000)}`;
  const otpCode = generateSixDigitOtp();

  const newCustomer: CustomerProfile = {
    uid,
    membershipNumber: `LG-${1000 + state.customerProfiles.length + 1}`,
    fullName: input.fullName.trim(),
    nationalId: idCheck.normalized,
    email,
    phone: phoneCheck.e164,
    calendarType: dobCheck.calendarType,
    birthDateOriginal: dobCheck.birthDateOriginal,
    birthDateGregorian: dobCheck.birthDateGregorian,
    emailVerified: false, // Staff CANNOT bypass OTP verification!
    accountStatus: 'pending_setup',
    createdByStaffId: staff.id,
    setupTokenHash: simpleSecureHash(`setup_${uid}_${otpCode}`),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  state.otpChallenges.forEach((ch) => {
    if (ch.email.toLowerCase() === email) ch.invalidated = true;
  });

  state.otpChallenges.unshift({
    id: `otp_${nowMs}`,
    email,
    targetUid: uid,
    purpose: 'staff_manual_setup',
    otpHash: simpleSecureHash(otpCode),
    expiresAtMs: nowMs + 5 * 60 * 1000,
    resendAvailableAtMs: nowMs + 60 * 1000,
    attempts: 0,
    maxAttempts: 5,
    used: false,
    invalidated: false,
    createdAt: nowIso,
  });

  state.customerProfiles.unshift(newCustomer);
  state.dispatchedEmails.unshift({
    id: `mail_${nowMs}`,
    toEmail: email,
    subject: 'إعداد حسابك وتأكيد البريد الإلكتروني — نادي لايف جيم | LIFE GYM',
    bodyText: `مرحباً ${newCustomer.fullName}، تمت إضافة ملفك المبدئي في لايف جيم. لتفعيل حسابك وتعيين كلمة المرور الخاصة بك، يرجى استخدام رمز التحقق OTP: ${otpCode} (صالح لمدة 5 دقائق).`,
    otpCodePreviewForSandbox: otpCode,
    setupLink: `/setup-account?email=${encodeURIComponent(email)}`,
    providerStatus: 'sent_via_provider',
    sentAt: nowIso,
  });

  state.auditLogs.unshift({
    id: `audit_${nowMs}`,
    actorType: 'staff',
    actorId: staff.id,
    actorName: staff.fullName,
    action: 'STAFF_CREATE_UNVERIFIED_CUSTOMER',
    entityType: 'customer_profile',
    entityId: uid,
    summaryAr: `إضافة ملف عميل غير مؤكد (${newCustomer.fullName}) وإرسال رمز OTP ورابط إعداد كلمة المرور للبريد (${email})`,
    createdAt: nowIso,
  });

  return { ok: true, customer: newCustomer, otpCodeForEmailDispatch: otpCode };
}

export function isCustomerRecordComplete(customer?: CustomerProfile): boolean {
  if (!customer) return false;
  return Boolean(
    customer.fullName?.trim() &&
      customer.nationalId?.trim() &&
      customer.email?.trim() &&
      customer.phone?.trim() &&
      customer.birthDateOriginal?.trim()
  );
}

/**
 * 3. Verify Email OTP (and set password if account was created manually by staff)
 */
export function verifyEmailOtpChallenge(
  state: LifeGymDatabaseState,
  params: {
    email: string;
    otpCode: string;
    newPasswordForSetup?: string;
    confirmPasswordForSetup?: string;
    nowMs?: number;
  }
): { ok: boolean; error?: string; customer?: CustomerProfile } {
  const email = params.email.trim().toLowerCase();
  const nowMs = params.nowMs ?? Date.now();

  const existingCustomerByEmail = state.customerProfiles.find(
    (c) => c.email.toLowerCase() === email
  );
  if (!existingCustomerByEmail || !isCustomerRecordComplete(existingCustomerByEmail)) {
    return {
      ok: false,
      error: 'لا يوجد بيانات للتفعيل الرجاء انشاء حساب لتتمكن من تسجيل الدخول',
    };
  }

  const challenge = state.otpChallenges.find(
    (ch) => ch.email.toLowerCase() === email && !ch.invalidated && !ch.used
  );

  if (!challenge) {
    return { ok: false, error: 'لا يوجد رمز تحقق نشط لهذا البريد الإلكتروني أو تم استخدامه مسبقًا' };
  }

  if (nowMs > challenge.expiresAtMs) {
    challenge.invalidated = true;
    return { ok: false, error: 'انتهت صلاحية رمز التحقق (5 دقائق). يرجى طلب إعادة إرسال رمز جديد' };
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    challenge.invalidated = true;
    return { ok: false, error: 'تم تجاوز الحد الأقصى للمحاولات (5 محاولات). تم إبطال الرمز، يرجى طلب رمز جديد' };
  }

  challenge.attempts += 1;

  const cleanOtp = params.otpCode.trim();
  if (simpleSecureHash(cleanOtp) !== challenge.otpHash) {
    const remaining = challenge.maxAttempts - challenge.attempts;
    if (remaining <= 0) {
      challenge.invalidated = true;
      return { ok: false, error: 'رمز التحقق غير صحيح. تم استنفاد المحاولات الـ 5 وإبطال الرمز' };
    }
    return { ok: false, error: `رمز التحقق غير صحيح. المحاولات المتبقية: ${remaining}` };
  }

  const customer = state.customerProfiles.find((c) => c.uid === challenge.targetUid);
  if (!customer || !isCustomerRecordComplete(customer)) {
    return {
      ok: false,
      error: 'لا يوجد بيانات للتفعيل الرجاء انشاء حساب لتتمكن من تسجيل الدخول',
    };
  }

  // If account was created manually by staff, customer MUST set their own password now
  if (customer.accountStatus === 'pending_setup' || !customer.passwordHash) {
    const passCheck = validatePasswordStrength(
      params.newPasswordForSetup ?? '',
      params.confirmPasswordForSetup
    );
    if (!passCheck.valid) {
      // Revert attempt increment so user can submit valid password
      challenge.attempts -= 1;
      return {
        ok: false,
        error: passCheck.error || 'يرجى تعيين كلمة مرور قوية لتفعيل الحساب المضاف عبر الموظف',
      };
    }
    customer.passwordHash = simpleSecureHash(params.newPasswordForSetup!);
  }

  challenge.used = true;
  challenge.invalidated = true;
  customer.emailVerified = true;
  customer.accountStatus = 'active';
  customer.updatedAt = new Date(nowMs).toISOString();

  state.auditLogs.unshift({
    id: `audit_${nowMs}`,
    actorType: 'customer',
    actorId: customer.uid,
    actorName: customer.fullName,
    action: 'VERIFY_OTP_ACTIVATE_ACCOUNT',
    entityType: 'customer_profile',
    entityId: customer.uid,
    summaryAr: `تأكيد البريد الإلكتروني (${customer.email}) عبر OTP وتفعيل الحساب بنجاح`,
    createdAt: customer.updatedAt,
  });

  return { ok: true, customer };
}

/**
 * 3b. Authenticate Customer Login via Email & Password
 */
export function authenticateCustomerLogin(
  state: LifeGymDatabaseState,
  params: {
    email: string;
    password: string;
  }
): { ok: boolean; error?: string; customer?: CustomerProfile } {
  const email = (params.email || '').trim().toLowerCase();
  const password = params.password || '';

  if (!email || !password) {
    return { ok: false, error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' };
  }

  const customer = state.customerProfiles.find((c) => c.email.toLowerCase() === email);
  if (!customer || !isCustomerRecordComplete(customer)) {
    return {
      ok: false,
      error: 'لا يوجد بيانات للتفعيل الرجاء انشاء حساب لتتمكن من تسجيل الدخول',
    };
  }

  if (!customer.emailVerified || customer.accountStatus !== 'active') {
    return {
      ok: false,
      error: 'هذا الحساب غير مفعل بعد. يرجى تأكيد البريد الإلكتروني وتفعيل الحساب عبر رمز التحقق OTP أولاً',
    };
  }

  if (!customer.passwordHash || simpleSecureHash(password) !== customer.passwordHash) {
    return { ok: false, error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' };
  }

  return { ok: true, customer };
}

/**
 * Resend OTP with 60-second cooldown and invalidation of old codes.
 */
export function resendEmailOtpChallenge(
  state: LifeGymDatabaseState,
  emailInput: string,
  nowMs = Date.now()
): { ok: boolean; error?: string; otpCodeForEmailDispatch?: string } {
  const email = emailInput.trim().toLowerCase();
  const customer = state.customerProfiles.find((c) => c.email.toLowerCase() === email);
  if (!customer || !isCustomerRecordComplete(customer)) {
    return {
      ok: false,
      error: 'لا يوجد بيانات للتفعيل الرجاء انشاء حساب لتتمكن من تسجيل الدخول',
    };
  }
  if (customer.emailVerified && customer.accountStatus === 'active') {
    return { ok: false, error: 'هذا الحساب مفعل ومؤكد بالفعل' };
  }

  const latestChallenge = state.otpChallenges.find((ch) => ch.email.toLowerCase() === email);
  if (latestChallenge && nowMs < latestChallenge.resendAvailableAtMs) {
    const waitSec = Math.ceil((latestChallenge.resendAvailableAtMs - nowMs) / 1000);
    return {
      ok: false,
      error: `يرجى الانتظار ${waitSec} ثانية قبل طلب إعادة إرسال رمز التحقق`,
    };
  }

  // Invalidate all previous challenges
  state.otpChallenges.forEach((ch) => {
    if (ch.email.toLowerCase() === email) ch.invalidated = true;
  });

  const otpCode = generateSixDigitOtp();
  const nowIso = new Date(nowMs).toISOString();
  state.otpChallenges.unshift({
    id: `otp_${nowMs}`,
    email,
    targetUid: customer.uid,
    purpose: customer.createdByStaffId ? 'staff_manual_setup' : 'self_register',
    otpHash: simpleSecureHash(otpCode),
    expiresAtMs: nowMs + 5 * 60 * 1000,
    resendAvailableAtMs: nowMs + 60 * 1000,
    attempts: 0,
    maxAttempts: 5,
    used: false,
    invalidated: false,
    createdAt: nowIso,
  });

  state.dispatchedEmails.unshift({
    id: `mail_${nowMs}`,
    toEmail: email,
    subject: 'إعادة إرسال رمز التحقق OTP — نادي لايف جيم | LIFE GYM',
    bodyText: `رمز التحقق الجديد الخاص بك هو: ${otpCode} (صالح لمدة 5 دقائق). تم إبطال جميع الرموز السابقة.`,
    otpCodePreviewForSandbox: otpCode,
    providerStatus: 'sent_via_provider',
    sentAt: nowIso,
  });

  return { ok: true, otpCodeForEmailDispatch: otpCode };
}

/**
 * 4. Add Child / Dependent under Guardian Account
 * - No limit on number of children per guardian
 * - Prevents duplicate child National ID
 * - Guardian does NOT need to have an active gym membership
 */
export function addDependentChild(
  state: LifeGymDatabaseState,
  input: {
    guardianUid: string;
    fullName: string;
    nationalId: string;
    relationship: CustomerDependent['relationship'];
    calendarType: CalendarType;
    birthDateOriginal: string;
    guardianConsent: boolean;
  }
): { ok: boolean; error?: string; dependent?: CustomerDependent } {
  const guardian = state.customerProfiles.find((c) => c.uid === input.guardianUid);
  if (!guardian) {
    return { ok: false, error: 'حساب ولي الأمر غير موجود' };
  }
  if (!input.guardianConsent) {
    return { ok: false, error: 'يجب الموافقة على إقرار ولي الأمر وضوابط حماية بيانات الطفل' };
  }

  const idCheck = validateSaudiNationalId(input.nationalId);
  if (!idCheck.valid) return { ok: false, error: idCheck.error };

  const dobCheck = parseAndValidateBirthDate(input.birthDateOriginal, input.calendarType);
  if (!dobCheck.valid) return { ok: false, error: dobCheck.error };

  // Prevent duplicate child profile across dependents
  if (state.customerDependents.some((d) => d.nationalId === idCheck.normalized)) {
    return {
      ok: false,
      error: 'يوجد ملف طفل مسجل مسبقًا بنفس رقم الهوية/الإقامة؛ يمنع تكرار ملف الطفل',
    };
  }

  const nowIso = new Date().toISOString();
  const dependent: CustomerDependent = {
    id: `dep_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    guardianUid: guardian.uid,
    fullName: input.fullName.trim(),
    nationalId: idCheck.normalized,
    relationship: input.relationship,
    calendarType: dobCheck.calendarType,
    birthDateOriginal: dobCheck.birthDateOriginal,
    birthDateGregorian: dobCheck.birthDateGregorian,
    guardianConsent: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  state.customerDependents.push(dependent);
  return { ok: true, dependent };
}

/**
 * 5. Link Eligible Independent Child Account to Guardian's Child Profile
 * - Enforces minimum age policy (default 13 years) and guardian consent
 * - Requires independent verified email account
 * - Keeps ONE child profile and ONE membership record (no duplication)
 */
export function linkIndependentChildAccount(
  state: LifeGymDatabaseState,
  input: {
    guardianUid: string;
    dependentId: string;
    independentAccountEmail: string;
    independentPhoneLocalOrE164: string;
    password: string;
    guardianConsentConfirmed: boolean;
    referenceDateISO?: string;
  }
): { ok: boolean; error?: string; linkedAccount?: CustomerProfile; dependent?: CustomerDependent } {
  const dependent = state.customerDependents.find(
    (d) => d.id === input.dependentId && d.guardianUid === input.guardianUid
  );
  if (!dependent) {
    return { ok: false, error: 'ملف الطفل غير موجود أو غير مرتبط بحساب ولي الأمر الحالي' };
  }
  if (dependent.linkedAccountUid) {
    return { ok: false, error: 'هذا الطفل مرتبط بالفعل بحساب دخول مستقل' };
  }
  if (!input.guardianConsentConfirmed) {
    return { ok: false, error: 'موافقة ولي الأمر إلزامية لإنشاء وربط حساب مستقل للابن/الابنة' };
  }

  const minAge = state.cmsContent.minIndependentChildAge || 13;
  const dobCheck = parseAndValidateBirthDate(
    dependent.birthDateOriginal,
    dependent.calendarType,
    input.referenceDateISO
  );
  const ageYears = dobCheck.ageYears ?? 0;
  if (ageYears < minAge) {
    return {
      ok: false,
      error: `عمر المستفيد (${ageYears} سنوات) أقل من السن المؤهل لإنشاء حساب دخول مستقل (${minAge} سنة). يستمر ولي الأمر في إدارة اشتراكه.`,
    };
  }

  const email = input.independentAccountEmail.trim().toLowerCase();
  if (state.customerProfiles.some((c) => c.email.toLowerCase() === email)) {
    return { ok: false, error: 'يجب استخدام بريد إلكتروني مستقل غير مستخدم في حساب آخر' };
  }

  const phoneCheck = validateSaudiPhone(input.independentPhoneLocalOrE164);
  if (!phoneCheck.valid) return { ok: false, error: phoneCheck.error };
  if (state.customerProfiles.some((c) => c.phone === phoneCheck.e164)) {
    return { ok: false, error: 'رقم الجوال مسجل بالفعل لحساب آخر' };
  }

  const passCheck = validatePasswordStrength(input.password);
  if (!passCheck.valid) return { ok: false, error: passCheck.error };

  const nowIso = new Date().toISOString();
  const independentUid = `cust_youth_${Date.now()}`;

  const independentProfile: CustomerProfile = {
    uid: independentUid,
    membershipNumber: `LG-${1000 + state.customerProfiles.length + 1}`,
    fullName: dependent.fullName,
    nationalId: dependent.nationalId,
    email,
    phone: phoneCheck.e164,
    calendarType: dependent.calendarType,
    birthDateOriginal: dependent.birthDateOriginal,
    birthDateGregorian: dependent.birthDateGregorian,
    emailVerified: true,
    accountStatus: 'active',
    passwordHash: simpleSecureHash(input.password),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Link to the single existing dependent profile without duplicating the child or memberships!
  dependent.linkedAccountUid = independentUid;
  dependent.updatedAt = nowIso;

  state.customerProfiles.push(independentProfile);
  state.dependentAccountLinks.push({
    id: `link_${Date.now()}`,
    dependentId: dependent.id,
    guardianUid: input.guardianUid,
    independentAccountUid: independentUid,
    verifiedByGuardian: true,
    linkedAt: nowIso,
  });

  return { ok: true, linkedAccount: independentProfile, dependent };
}

/**
 * 6. Submit Subscription Request (Gym or Martial Arts)
 * - Enforces <= 25 years age limit on Martial Arts beneficiary (NEVER on the guardian managing a child)
 * - Does NOT automatically activate membership upon submission
 */
export function submitSubscriptionRequest(
  state: LifeGymDatabaseState,
  input: {
    requesterUid: string;
    beneficiaryType: 'self' | 'dependent';
    dependentId?: string;
    planCategory: 'gym' | 'martial_arts';
    planId: string;
    selectedSportProgramId?: string;
    paymentMethod?: 'bank_transfer' | 'mada_pos' | 'cash_at_club';
    paymentReference?: string;
    referenceDateISO?: string;
  }
): { ok: boolean; error?: string; request?: SubscriptionRequest } {
  const requester = state.customerProfiles.find((c) => c.uid === input.requesterUid);
  if (!requester) {
    return { ok: false, error: 'يرجى تسجيل الدخول أولاً لتقديم طلب الاشتراك' };
  }
  if (!requester.emailVerified || requester.accountStatus !== 'active') {
    return { ok: false, error: 'لا يمكن تقديم طلب اشتراك قبل تأكيد البريد الإلكتروني عبر OTP وتفعيل الحساب' };
  }

  let beneficiaryId = requester.uid;
  let beneficiaryName = requester.fullName;
  let beneficiaryDobGregorian = requester.birthDateGregorian;

  if (input.beneficiaryType === 'dependent') {
    const dep = state.customerDependents.find(
      (d) => d.id === input.dependentId && d.guardianUid === requester.uid
    );
    if (!dep) {
      return { ok: false, error: 'يرجى اختيار الطفل/المستفيد الصحيح المرتبط بحسابك' };
    }
    beneficiaryId = dep.id;
    beneficiaryName = dep.fullName;
    beneficiaryDobGregorian = dep.birthDateGregorian;
  }

  if (input.planCategory === 'gym') {
    const plan = state.gymPlans.find((p) => p.id === input.planId && p.isPublished);
    if (!plan) return { ok: false, error: 'باقة الجيم المختارة غير متاحة' };

    const nowIso = new Date().toISOString();
    const request: SubscriptionRequest = {
      id: `req_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      requestNumber: `REQ-GYM-${Math.floor(1000 + Math.random() * 9000)}`,
      requesterUid: requester.uid,
      requesterName: requester.fullName,
      requesterPhone: requester.phone,
      beneficiaryType: input.beneficiaryType,
      beneficiaryId,
      beneficiaryName,
      beneficiaryBirthDateGregorian: beneficiaryDobGregorian,
      planCategory: 'gym',
      planId: plan.id,
      planName: plan.name,
      amountSar: plan.priceSar,
      requestStatus: 'pending_review',
      paymentStatus: 'unverified', // Uploading a receipt or ref is NOT final payment verification!
      paymentMethod: input.paymentMethod || 'cash_at_club',
      paymentReference: input.paymentReference?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.subscriptionRequests.unshift(request);
    return { ok: true, request };
  } else {
    const plan = state.sportsPlans.find((p) => p.id === input.planId && p.isPublished);
    if (!plan) return { ok: false, error: 'باقة الألعاب القتالية المختارة غير متاحة' };

    const maxAge = plan.maxAgeYears || state.cmsContent.maxMartialArtsAgeDefault || 25;
    // Check age strictly on the BENEFICIARY (child or self), NOT the guardian!
    const ageCheck = checkMartialArtsAgeEligibility(
      beneficiaryDobGregorian,
      maxAge,
      input.referenceDateISO
    );
    if (!ageCheck.eligible) {
      return { ok: false, error: ageCheck.reason };
    }

    const sportProgram =
      state.sportsPrograms.find((sp) => sp.id === input.selectedSportProgramId) ||
      state.sportsPrograms[0];

    const nowIso = new Date().toISOString();
    const request: SubscriptionRequest = {
      id: `req_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      requestNumber: `REQ-MA-${Math.floor(1000 + Math.random() * 9000)}`,
      requesterUid: requester.uid,
      requesterName: requester.fullName,
      requesterPhone: requester.phone,
      beneficiaryType: input.beneficiaryType,
      beneficiaryId,
      beneficiaryName,
      beneficiaryBirthDateGregorian: beneficiaryDobGregorian,
      planCategory: 'martial_arts',
      planId: plan.id,
      planName: plan.name,
      selectedSportProgramId: sportProgram.id,
      selectedSportName: sportProgram.nameAr,
      amountSar: plan.priceSar,
      requestStatus: 'pending_review',
      paymentStatus: 'unverified',
      paymentMethod: input.paymentMethod || 'cash_at_club',
      paymentReference: input.paymentReference?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.subscriptionRequests.unshift(request);
    return { ok: true, request };
  }
}

/**
 * 7. Verify Payment & Approve/Reject Subscription Request (Idempotent Transaction)
 * - Separates Request Status, Payment Verification Status, and Membership Activation
 * - Prevents creating duplicate memberships from the same request (Idempotency)
 */
export function reviewAndActivateSubscriptionRequest(
  state: LifeGymDatabaseState,
  input: {
    staffId: string;
    requestId: string;
    decision: 'verify_payment_only' | 'approve_and_activate' | 'reject';
    rejectionReason?: string;
    activationStartDateISO?: string;
  }
): {
  ok: boolean;
  error?: string;
  request?: SubscriptionRequest;
  gymMembership?: GymMembership;
  sportsMembership?: SportsMembership;
} {
  const staff = state.staffProfiles.find((s) => s.id === input.staffId && s.active);
  if (!staff) return { ok: false, error: 'حساب الموظف غير صالح' };

  const request = state.subscriptionRequests.find((r) => r.id === input.requestId);
  if (!request) return { ok: false, error: 'طلب الاشتراك غير موجود' };

  const nowIso = new Date().toISOString();

  if (input.decision === 'reject') {
    if (!input.rejectionReason || input.rejectionReason.trim().length < 3) {
      return { ok: false, error: 'يرجى كتابة سبب رفض الطلب بوضوح' };
    }
    request.requestStatus = 'rejected';
    request.paymentStatus = 'rejected';
    request.rejectionReason = input.rejectionReason.trim();
    request.reviewedByStaffId = staff.id;
    request.reviewedAt = nowIso;
    request.updatedAt = nowIso;
    return { ok: true, request };
  }

  if (input.decision === 'verify_payment_only') {
    if (!hasStaffPermission(staff.roleCode, 'review_payments')) {
      return { ok: false, error: 'ليس لديك صلاحية مراجعة وتأكيد المدفوعات' };
    }
    request.paymentStatus = 'verified';
    request.reviewedByStaffId = staff.id;
    request.reviewedAt = nowIso;
    request.updatedAt = nowIso;
    return { ok: true, request };
  }

  // approve_and_activate: Idempotency check
  if (request.requestStatus === 'approved' && request.resultingMembershipId) {
    return {
      ok: false,
      error: 'تمت الموافقة على هذا الطلب وتفعيل العضوية مسبقًا (منع ازدواجية العضويات Idempotency)',
    };
  }

  if (
    !hasStaffPermission(staff.roleCode, 'activate_memberships') &&
    !hasStaffPermission(staff.roleCode, 'review_payments')
  ) {
    return { ok: false, error: 'ليس لديك صلاحية تفعيل الاشتراكات' };
  }

  const startDate = input.activationStartDateISO || getRiyadhTodayISO();
  request.paymentStatus = 'verified';
  request.requestStatus = 'approved';
  request.reviewedByStaffId = staff.id;
  request.reviewedAt = nowIso;
  request.updatedAt = nowIso;

  const requesterCustomer = state.customerProfiles.find((c) => c.uid === request.requesterUid);
  const unifiedCustomerMemNumber =
    requesterCustomer?.membershipNumber || `LG-${1000 + state.customerProfiles.length}`;

  if (request.planCategory === 'gym') {
    const plan = state.gymPlans.find((p) => p.id === request.planId) || state.gymPlans[0];
    const baseEndDate = calculateMembershipEndDate(startDate, plan.durationMonths, 0);
    const endDate = calculateMembershipEndDate(startDate, plan.durationMonths, plan.BonusDays);

    const gymMem: GymMembership = {
      id: `gym_mem_${Date.now()}`,
      membershipNumber: unifiedCustomerMemNumber,
      customerUid: request.requesterUid,
      beneficiaryId: request.beneficiaryId,
      beneficiaryName: request.beneficiaryName,
      planId: plan.id,
      planName: plan.name,
      planSnapshot: { ...plan },
      pricePaidSar: plan.priceSar,
      status: 'active',
      startDate,
      baseEndDate,
      endDate,
      bonusDaysAdded: plan.BonusDays,
      extensionDaysAdded: 0,
      pauseDaysUsed: 0,
      pauseCountUsed: 0,
      sourceRequestId: request.id,
      activatedByStaffId: staff.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    request.resultingMembershipId = gymMem.id;
    state.gymMemberships.unshift(gymMem);
    state.notifications.unshift({
      id: `notif_${Date.now()}`,
      recipientUid: request.requesterUid,
      title: 'تم تفعيل عضوية الجيم بنجاح',
      message: `تم تأكيد الدفع وتفعيل (${plan.name}) للمستفيد ${request.beneficiaryName} برقم عضوية ${gymMem.membershipNumber}.`,
      category: 'subscription',
      read: false,
      createdAt: nowIso,
    });

    return { ok: true, request, gymMembership: gymMem };
  } else {
    const plan = state.sportsPlans.find((p) => p.id === request.planId) || state.sportsPlans[0];
    const endDate = calculateMembershipEndDate(startDate, plan.durationMonths, plan.BonusDays ?? 0);
    const periodEndDate =
      plan.balanceType === 'weekly'
        ? calculateMembershipEndDate(startDate, 0, 7)
        : endDate;

    const sportsMem: SportsMembership = {
      id: `sp_mem_${Date.now()}`,
      membershipNumber: unifiedCustomerMemNumber,
      accountOwnerUid: request.requesterUid,
      beneficiaryType: request.beneficiaryType,
      beneficiaryId: request.beneficiaryId,
      beneficiaryName: request.beneficiaryName,
      guardianName: request.beneficiaryType === 'dependent' ? request.requesterName : undefined,
      planId: plan.id,
      planName: plan.name,
      selectedSportProgramId: request.selectedSportProgramId || 'prog_kickboxing',
      selectedSportName: request.selectedSportName || 'كيك بوكسينج — Kickboxing',
      planSnapshot: { ...plan },
      pricePaidSar: plan.priceSar,
      status: 'active',
      startDate,
      endDate,
      balanceType: plan.balanceType,
      totalSessionsAllocated: plan.totalSessions,
      sessionsUsed: 0,
      sessionsRemaining: plan.totalSessions,
      currentPeriodSessionsAllocated: plan.periodSessionsLimit,
      currentPeriodSessionsUsed: 0,
      currentPeriodSessionsRemaining: plan.periodSessionsLimit,
      currentPeriodStartDate: startDate,
      currentPeriodEndDate: periodEndDate,
      pauseDaysUsed: 0,
      pauseCountUsed: 0,
      sourceRequestId: request.id,
      activatedByStaffId: staff.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    request.resultingMembershipId = sportsMem.id;
    state.sportsMemberships.unshift(sportsMem);
    state.notifications.unshift({
      id: `notif_${Date.now()}`,
      recipientUid: request.requesterUid,
      title: 'تم تفعيل اشتراك الألعاب القتالية',
      message: `تم تفعيل (${plan.name}) للمستفيد ${request.beneficiaryName} برصيد ${plan.totalSessions} حصة ورقم عضوية ${sportsMem.membershipNumber}.`,
      category: 'subscription',
      read: false,
      createdAt: nowIso,
    });

    return { ok: true, request, sportsMembership: sportsMem };
  }
}

/**
 * 8. Strict Atomic Session Attendance Check-In & Deduction
 * Rules enforced:
 * - No deduction from another child's membership
 * - No deduction from father's membership when child attends
 * - No duplicate check-in for the same slot/idempotency key
 * - No exceeding total or weekly/monthly session balance
 * - No attendance for expired, paused, or frozen memberships
 */
export function recordSportsSessionAttendance(
  state: LifeGymDatabaseState,
  input: {
    staffId: string;
    membershipId: string;
    expectedBeneficiaryId: string;
    identityVerifiedByStaff: boolean;
    attendanceDateISO?: string;
    attendanceTimeHHMM?: string;
    idempotencyKey?: string;
  }
): {
  ok: boolean;
  error?: string;
  attendance?: SportsAttendanceRecord;
  updatedMembership?: SportsMembership;
} {
  const staff = state.staffProfiles.find((s) => s.id === input.staffId && s.active);
  if (!staff || !hasStaffPermission(staff.roleCode, 'record_attendance')) {
    return { ok: false, error: 'ليس لديك صلاحية تسجيل حضور الحصص التدريبية' };
  }

  if (!input.identityVerifiedByStaff) {
    return { ok: false, error: 'يجب التأشير على التحقق من هوية المستفيد الحاضر قبل تأكيد الحضور' };
  }

  const membership = state.sportsMemberships.find((m) => m.id === input.membershipId);
  if (!membership) {
    return { ok: false, error: 'الاشتراك الرياضي غير موجود' };
  }

  // Strict Beneficiary Match: Never deduct from another child or from the father's membership
  if (membership.beneficiaryId !== input.expectedBeneficiaryId) {
    return {
      ok: false,
      error: 'خطأ أمني: العضوية المختارة لا تخص المستفيد الحاضر؛ يمنع الخصم من عضوية طفل آخر أو عضوية الأب',
    };
  }

  if (membership.status === 'paused' || membership.status === 'frozen') {
    return {
      ok: false,
      error: 'لا يمكن تسجيل حضور لعضوية موقوفة أو مجمدة حاليًا',
    };
  }

  if (membership.status !== 'active') {
    return {
      ok: false,
      error: 'لا يمكن تسجيل حضور لعضوية غير نشطة أو منتهية',
    };
  }

  const attendanceDate = input.attendanceDateISO || getRiyadhTodayISO();
  const dayMetrics = calculateMembershipDayMetrics(membership.startDate, membership.endDate, attendanceDate);
  if (dayMetrics.isExpiredByDate) {
    membership.status = 'expired';
    return {
      ok: false,
      error: `انتهت مدة صلاحية العضوية بتاريخ ${membership.endDate}؛ لا يسمح باستخدام الرصيد المتبقي بعد انتهاء العضوية`,
    };
  }

  if (membership.sessionsRemaining <= 0) {
    return {
      ok: false,
      error: 'تم استنفاد كامل رصيد الحصص المخصص لهذه الباقة (الرصيد المتبقي: 0)',
    };
  }

  if (membership.currentPeriodSessionsRemaining <= 0) {
    return {
      ok: false,
      error: 'تم استنفاد الحد الأقصى لحصص الفترة الحالية (الأسبوعية/الشهرية)',
    };
  }

  const attendanceTime =
    input.attendanceTimeHHMM ||
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Riyadh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());

  const idempotencyKey =
    input.idempotencyKey || `${membership.id}_${attendanceDate}_${attendanceTime}`;

  // Prevent duplicate deduction
  const existingDuplicate = state.sportsAttendance.find(
    (a) => a.status === 'present' && a.idempotencyKey === idempotencyKey
  );
  if (existingDuplicate) {
    return {
      ok: false,
      error: 'تم تسجيل حضور هذه الحصة لهذا المستفيد بالفعل؛ يمنع الخصم المكرر',
    };
  }

  // Atomic deduction
  membership.sessionsUsed += 1;
  membership.sessionsRemaining -= 1;
  membership.currentPeriodSessionsUsed += 1;
  membership.currentPeriodSessionsRemaining -= 1;
  const nowIso = new Date().toISOString();
  membership.updatedAt = nowIso;

  const attendanceRecord: SportsAttendanceRecord = {
    id: `att_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    membershipId: membership.id,
    membershipNumber: membership.membershipNumber,
    accountOwnerUid: membership.accountOwnerUid,
    beneficiaryType: membership.beneficiaryType,
    beneficiaryId: membership.beneficiaryId,
    beneficiaryName: membership.beneficiaryName,
    sportProgramId: membership.selectedSportProgramId,
    sportName: membership.selectedSportName,
    attendanceDate,
    attendanceTime,
    status: 'present',
    remainingBalanceAfter: membership.sessionsRemaining,
    recordedByStaffId: staff.id,
    recordedByStaffName: staff.fullName,
    idempotencyKey,
    createdAt: nowIso,
  };

  state.sportsAttendance.unshift(attendanceRecord);

  state.auditLogs.unshift({
    id: `audit_${Date.now()}`,
    actorType: 'staff',
    actorId: staff.id,
    actorName: staff.fullName,
    action: 'RECORD_SPORTS_ATTENDANCE',
    entityType: 'sports_membership',
    entityId: membership.id,
    summaryAr: `تسجيل حضور حصة (${membership.selectedSportName}) للمستفيد (${membership.beneficiaryName}) وخصم حصة واحدة — المتبقي: ${membership.sessionsRemaining}`,
    createdAt: nowIso,
  });

  state.notifications.unshift({
    id: `notif_${Date.now()}`,
    recipientUid: membership.accountOwnerUid,
    title: 'تأكيد حضور حصة تدريبية',
    message: `تم تسجيل حضور ${membership.beneficiaryName} في حصة (${membership.selectedSportName}) بتاريخ ${attendanceDate} الساعة ${attendanceTime}. الرصيد المتبقي: ${membership.sessionsRemaining} حصص.`,
    category: 'attendance',
    read: false,
    createdAt: nowIso,
  });

  return {
    ok: true,
    attendance: attendanceRecord,
    updatedMembership: membership,
  };
}

/**
 * 9. Administrative Reversal of Erroneously Recorded Attendance
 */
export function reverseSportsSessionAttendance(
  state: LifeGymDatabaseState,
  input: {
    staffId: string;
    attendanceId: string;
    reason: string;
  }
): { ok: boolean; error?: string; attendance?: SportsAttendanceRecord; membership?: SportsMembership } {
  const staff = state.staffProfiles.find((s) => s.id === input.staffId && s.active);
  if (!staff || !hasStaffPermission(staff.roleCode, 'reverse_attendance')) {
    return { ok: false, error: 'ليس لديك صلاحية إدارية لعكس الحضور المسجل' };
  }

  if (!input.reason || input.reason.trim().length < 4) {
    return { ok: false, error: 'يرجى كتابة سبب عكس الحضور المسجل بالخطأ للتدقيق' };
  }

  const attendance = state.sportsAttendance.find((a) => a.id === input.attendanceId);
  if (!attendance) return { ok: false, error: 'سجل الحضور غير موجود' };
  if (attendance.status === 'reversed') {
    return { ok: false, error: 'تم عكس سجل الحضور هذا مسبقًا' };
  }

  const membership = state.sportsMemberships.find((m) => m.id === attendance.membershipId);
  if (!membership) return { ok: false, error: 'العضوية المرتبطة غير موجودة' };

  const nowIso = new Date().toISOString();
  attendance.status = 'reversed';
  attendance.reversalReason = input.reason.trim();
  attendance.reversedByStaffId = staff.id;
  attendance.reversedAt = nowIso;

  membership.sessionsUsed = Math.max(0, membership.sessionsUsed - 1);
  membership.sessionsRemaining = Math.min(
    membership.totalSessionsAllocated,
    membership.sessionsRemaining + 1
  );
  membership.currentPeriodSessionsUsed = Math.max(0, membership.currentPeriodSessionsUsed - 1);
  membership.currentPeriodSessionsRemaining = Math.min(
    membership.currentPeriodSessionsAllocated,
    membership.currentPeriodSessionsRemaining + 1
  );
  membership.updatedAt = nowIso;

  state.auditLogs.unshift({
    id: `audit_${Date.now()}`,
    actorType: 'staff',
    actorId: staff.id,
    actorName: staff.fullName,
    action: 'REVERSE_SPORTS_ATTENDANCE',
    entityType: 'sports_attendance',
    entityId: attendance.id,
    summaryAr: `عكس حضور مسجل بالخطأ للمستفيد (${attendance.beneficiaryName}) وإعادة حصة واحدة للرصيد. السبب: ${attendance.reversalReason}`,
    createdAt: nowIso,
  });

  return { ok: true, attendance, membership };
}

/**
 * 10. Pause, Extend, Freeze, or Renew Membership (Isolated to Target Membership Only)
 */
export function performMembershipLifecycleOperation(
  state: LifeGymDatabaseState,
  input: {
    staffId: string;
    membershipCategory: 'gym' | 'martial_arts';
    membershipId: string;
    operationType: MembershipOperationLog['operationType'];
    days: number;
    months?: number;
    selectedPlanId?: string;
    reason: string;
  }
): { ok: boolean; error?: string; operationLog?: MembershipOperationLog } {
  const staff = state.staffProfiles.find((s) => s.id === input.staffId && s.active);
  if (!staff) return { ok: false, error: 'حساب الموظف غير صالح' };

  if (!input.reason || input.reason.trim().length < 3) {
    return { ok: false, error: 'يجب تسجيل سبب العملية الإدارية في السجل' };
  }

  const nowIso = new Date().toISOString();
  const todayISO = getRiyadhTodayISO();

  if (input.membershipCategory === 'gym') {
    const target = state.gymMemberships.find((m) => m.id === input.membershipId);
    if (!target) return { ok: false, error: 'عضوية الجيم غير موجودة' };

    const isCurrentlyExpired =
      target.status === 'expired' ||
      calculateMembershipDayMetrics(target.startDate, target.endDate, todayISO).isExpiredByDate;

    const beforeState = {
      status: target.status,
      endDate: target.endDate,
      pauseDaysUsed: target.pauseDaysUsed,
    };

    let selectedPlan: GymPlan | undefined;
    let monthsAffected: number | undefined;
    let daysAffected = input.days;
    let operationStatusLabel: MembershipOperationLog['operationStatusLabel'];

    if (input.operationType === 'pause') {
      if (!target.planSnapshot.allowPause) {
        return { ok: false, error: 'شروط هذه الباقة لا تسمح بالإيقاف المؤقت' };
      }
      if (target.pauseCountUsed >= target.planSnapshot.maxPauseCount) {
        return { ok: false, error: 'تم استنفاد الحد الأقصى لعدد مرات الإيقاف المسموحة للباقة' };
      }
      if (target.pauseDaysUsed + input.days > target.planSnapshot.maxPauseDaysTotal) {
        return {
          ok: false,
          error: `عدد أيام الإيقاف يتجاوز الرصيد المتبقي (${
            target.planSnapshot.maxPauseDaysTotal - target.pauseDaysUsed
          } يوم)`,
        };
      }
      target.pauseCountUsed += 1;
      target.pauseDaysUsed += input.days;
      target.endDate = calculateMembershipEndDate(target.endDate, 0, input.days);
      target.status = 'paused';
      operationStatusLabel = 'تم الإيقاف';
    } else if (input.operationType === 'resume' || input.operationType === 'unfreeze') {
      target.status = 'active';
      operationStatusLabel = 'تم الاستئناف';
    } else if (input.operationType === 'freeze') {
      target.status = 'frozen';
      operationStatusLabel = 'تم التجميد';
    } else if (input.operationType === 'extend' || input.operationType === 'bonus_days') {
      if (input.selectedPlanId && isCurrentlyExpired) {
        return {
          ok: false,
          error: 'الاشتراك منتهي حاليًا؛ يُستخدم (التمديد) للاشتراكات السارية فقط، بينما يُستخدم (التجديد) للاشتراك المنتهي',
        };
      }
      if (input.selectedPlanId || input.months) {
        selectedPlan =
          state.gymPlans.find((p) => p.id === input.selectedPlanId) ||
          state.gymPlans.find((p) => p.durationMonths === input.months) ||
          target.planSnapshot;
        monthsAffected = input.months || selectedPlan.durationMonths;
        const prevEnd = target.endDate;
        const newEnd = calculateMembershipEndDate(prevEnd, monthsAffected, 0);
        daysAffected = calculateMembershipDayMetrics(prevEnd, newEnd, prevEnd).totalDays;
        target.extensionDaysAdded += daysAffected;
        target.endDate = newEnd;
        target.lastActionBadge = 'تم التمديد';
        operationStatusLabel = 'تم التمديد';
      } else {
        target.extensionDaysAdded += input.days;
        target.endDate = calculateMembershipEndDate(target.endDate, 0, input.days);
        operationStatusLabel = 'تم التمديد';
      }
    } else if (input.operationType === 'renew') {
      if (input.selectedPlanId && !isCurrentlyExpired) {
        return {
          ok: false,
          error: 'الاشتراك ما زال ساريًا؛ يُستخدم (التمديد) للاشتراك الساري، و(التجديد) عند انتهاء الاشتراك فقط',
        };
      }
      selectedPlan =
        state.gymPlans.find((p) => p.id === input.selectedPlanId) ||
        state.gymPlans.find((p) => p.durationMonths === input.months) ||
        target.planSnapshot;
      monthsAffected = input.months || selectedPlan.durationMonths;
      const renewStartBase = isCurrentlyExpired ? todayISO : target.endDate;
      beforeState.endDate = renewStartBase;
      const newEnd = calculateMembershipEndDate(renewStartBase, monthsAffected, 0);
      daysAffected = calculateMembershipDayMetrics(renewStartBase, newEnd, renewStartBase).totalDays;
      target.status = 'active';
      if (isCurrentlyExpired) {
        target.startDate = renewStartBase;
        target.baseEndDate = newEnd;
      }
      target.endDate = newEnd;
      target.planId = selectedPlan.id;
      target.planName = selectedPlan.name;
      target.planSnapshot = { ...selectedPlan };
      target.pricePaidSar = selectedPlan.priceSar;
      target.lastActionBadge = 'تم التجديد';
      operationStatusLabel = 'تم التجديد';
    }

    target.updatedAt = nowIso;
    const afterState = {
      status: target.status,
      endDate: target.endDate,
      pauseDaysUsed: target.pauseDaysUsed,
    };

    const opLog: MembershipOperationLog = {
      id: `op_${Date.now()}`,
      membershipCategory: 'gym',
      membershipId: target.id,
      membershipNumber: target.membershipNumber,
      beneficiaryName: target.beneficiaryName,
      operationType: input.operationType,
      operationStatusLabel,
      monthsAffected,
      daysAffected,
      planId: selectedPlan?.id,
      planName: selectedPlan?.name,
      planPriceSar: selectedPlan?.priceSar,
      reason: input.reason.trim(),
      beforeState,
      afterState,
      performedByStaffId: staff.id,
      performedByStaffName: staff.fullName.split(' — ')[0].trim(),
      createdAt: nowIso,
    };

    state.membershipOperations.unshift(opLog);
    state.auditLogs.unshift({
      id: `audit_${Date.now()}`,
      actorType: 'staff',
      actorId: staff.id,
      actorName: staff.fullName,
      action: `MEMBERSHIP_${input.operationType.toUpperCase()}`,
      entityType: 'gym_membership',
      entityId: target.id,
      summaryAr: `تنفيذ عملية (${operationStatusLabel || input.operationType}) على عضوية الجيم ${target.membershipNumber} للمستفيد (${target.beneficiaryName}) — السبب: ${input.reason}`,
      beforeSnapshot: beforeState,
      afterSnapshot: afterState,
      createdAt: nowIso,
    });

    return { ok: true, operationLog: opLog };
  } else {
    const target = state.sportsMemberships.find((m) => m.id === input.membershipId);
    if (!target) return { ok: false, error: 'عضوية الألعاب القتالية غير موجودة' };

    const isCurrentlyExpired =
      target.status === 'expired' ||
      calculateMembershipDayMetrics(target.startDate, target.endDate, todayISO).isExpiredByDate;

    const beforeState = {
      status: target.status,
      endDate: target.endDate,
      pauseDaysUsed: target.pauseDaysUsed,
    };

    let selectedPlan: SportsPlan | undefined;
    let monthsAffected: number | undefined;
    let daysAffected = input.days;
    let operationStatusLabel: MembershipOperationLog['operationStatusLabel'];

    if (input.operationType === 'pause') {
      target.pauseCountUsed += 1;
      target.pauseDaysUsed += input.days;
      target.endDate = calculateMembershipEndDate(target.endDate, 0, input.days);
      target.status = 'paused';
      operationStatusLabel = 'تم الإيقاف';
    } else if (input.operationType === 'resume' || input.operationType === 'unfreeze') {
      target.status = 'active';
      operationStatusLabel = 'تم الاستئناف';
    } else if (input.operationType === 'freeze') {
      target.status = 'frozen';
      operationStatusLabel = 'تم التجميد';
    } else if (input.operationType === 'extend' || input.operationType === 'bonus_days') {
      if (input.selectedPlanId && isCurrentlyExpired) {
        return {
          ok: false,
          error: 'الاشتراك منتهي حاليًا؛ يُستخدم (التمديد) للاشتراكات السارية فقط، بينما يُستخدم (التجديد) للاشتراك المنتهي',
        };
      }
      if (input.selectedPlanId || input.months) {
        selectedPlan =
          state.sportsPlans.find((p) => p.id === input.selectedPlanId) ||
          state.sportsPlans.find((p) => p.durationMonths === input.months) ||
          target.planSnapshot;
        monthsAffected = input.months || selectedPlan.durationMonths;
        const prevEnd = target.endDate;
        const newEnd = calculateMembershipEndDate(prevEnd, monthsAffected, 0);
        daysAffected = calculateMembershipDayMetrics(prevEnd, newEnd, prevEnd).totalDays;
        target.endDate = newEnd;
        target.totalSessionsAllocated += selectedPlan.totalSessions;
        target.sessionsRemaining += selectedPlan.totalSessions;
        target.lastActionBadge = 'تم التمديد';
        operationStatusLabel = 'تم التمديد';
      } else {
        target.endDate = calculateMembershipEndDate(target.endDate, 0, input.days);
        operationStatusLabel = 'تم التمديد';
      }
    } else if (input.operationType === 'renew') {
      if (input.selectedPlanId && !isCurrentlyExpired) {
        return {
          ok: false,
          error: 'الاشتراك ما زال ساريًا؛ يُستخدم (التمديد) للاشتراك الساري، و(التجديد) عند انتهاء الاشتراك فقط',
        };
      }
      selectedPlan =
        state.sportsPlans.find((p) => p.id === input.selectedPlanId) ||
        state.sportsPlans.find((p) => p.durationMonths === input.months) ||
        target.planSnapshot;
      monthsAffected = input.months || selectedPlan.durationMonths;
      const renewStartBase = isCurrentlyExpired ? todayISO : target.endDate;
      beforeState.endDate = renewStartBase;
      const newEnd = calculateMembershipEndDate(renewStartBase, monthsAffected, 0);
      daysAffected = calculateMembershipDayMetrics(renewStartBase, newEnd, renewStartBase).totalDays;
      target.status = 'active';
      if (isCurrentlyExpired) {
        target.startDate = renewStartBase;
      }
      target.endDate = newEnd;
      target.planId = selectedPlan.id;
      target.planName = selectedPlan.name;
      target.planSnapshot = { ...selectedPlan };
      target.pricePaidSar = selectedPlan.priceSar;
      target.lastActionBadge = 'تم التجديد';
      target.totalSessionsAllocated += selectedPlan.totalSessions;
      target.sessionsRemaining += selectedPlan.totalSessions;
      target.currentPeriodSessionsAllocated = selectedPlan.periodSessionsLimit;
      target.currentPeriodSessionsRemaining = selectedPlan.periodSessionsLimit;
      target.currentPeriodSessionsUsed = 0;
      operationStatusLabel = 'تم التجديد';
    }

    target.updatedAt = nowIso;
    const afterState = {
      status: target.status,
      endDate: target.endDate,
      pauseDaysUsed: target.pauseDaysUsed,
    };

    const opLog: MembershipOperationLog = {
      id: `op_${Date.now()}`,
      membershipCategory: 'martial_arts',
      membershipId: target.id,
      membershipNumber: target.membershipNumber,
      beneficiaryName: target.beneficiaryName,
      operationType: input.operationType,
      operationStatusLabel,
      monthsAffected,
      daysAffected,
      planId: selectedPlan?.id,
      planName: selectedPlan?.name,
      planPriceSar: selectedPlan?.priceSar,
      reason: input.reason.trim(),
      beforeState,
      afterState,
      performedByStaffId: staff.id,
      performedByStaffName: staff.fullName.split(' — ')[0].trim(),
      createdAt: nowIso,
    };

    state.membershipOperations.unshift(opLog);
    state.auditLogs.unshift({
      id: `audit_${Date.now()}`,
      actorType: 'staff',
      actorId: staff.id,
      actorName: staff.fullName,
      action: `SPORTS_MEMBERSHIP_${input.operationType.toUpperCase()}`,
      entityType: 'sports_membership',
      entityId: target.id,
      summaryAr: `تنفيذ عملية (${operationStatusLabel || input.operationType}) على عضوية الألعاب القتالية ${target.membershipNumber} للمستفيد (${target.beneficiaryName}) — السبب: ${input.reason}`,
      beforeSnapshot: beforeState,
      afterSnapshot: afterState,
      createdAt: nowIso,
    });

    return { ok: true, operationLog: opLog };
  }
}

/**
 * 11. Get Shared Memberships for Either Guardian OR Linked Independent Child Account
 * Ensures that linking a child's independent account displays the exact same membership
 * and live session balance in both accounts without duplication!
 */
export function getVisibleSportsMembershipsForCustomer(
  state: LifeGymDatabaseState,
  customerUid: string
): SportsMembership[] {
  // Find any dependent record linked to this independent child account
  const linkedDependentIds = state.customerDependents
    .filter((d) => d.linkedAccountUid === customerUid || d.guardianUid === customerUid)
    .map((d) => d.id);

  return state.sportsMemberships.filter(
    (m) =>
      m.accountOwnerUid === customerUid ||
      m.beneficiaryId === customerUid ||
      linkedDependentIds.includes(m.beneficiaryId)
  );
}

/**
 * 12. Archive / Unarchive Customer Profile
 */
export function toggleArchiveCustomerProfile(
  state: LifeGymDatabaseState,
  input: {
    staffId: string;
    customerUid: string;
    archive: boolean;
  }
): { ok: boolean; error?: string; customer?: CustomerProfile } {
  const staff = state.staffProfiles.find((s) => s.id === input.staffId && s.active);
  if (!staff || !hasStaffPermission(staff.roleCode, 'manage_customers')) {
    return { ok: false, error: 'ليس لديك صلاحية أرشفة العملاء' };
  }

  const customer = state.customerProfiles.find((c) => c.uid === input.customerUid);
  if (!customer) {
    return { ok: false, error: 'ملف العميل غير موجود' };
  }

  const nowIso = new Date().toISOString();
  customer.isArchived = input.archive;
  customer.updatedAt = nowIso;

  state.auditLogs.unshift({
    id: `audit_${Date.now()}`,
    actorType: 'staff',
    actorId: staff.id,
    actorName: staff.fullName,
    action: input.archive ? 'ARCHIVE_CUSTOMER' : 'UNARCHIVE_CUSTOMER',
    entityType: 'customer_profile',
    entityId: customer.uid,
    summaryAr: input.archive
      ? `أرشفة ملف العميل (${customer.fullName}) برقم عضوية ${customer.membershipNumber}`
      : `استعادة ملف العميل (${customer.fullName}) من الأرشيف`,
    createdAt: nowIso,
  });

  return { ok: true, customer };
}

/**
 * 13. Staff Assigns a Subscription to a Customer from Customer Dossier Page (Pending Payment Confirmation)
 * - Appears in the customer's dossier without activating yet
 * - Staff can then confirm payment to activate on today's date or on a chosen start date
 */
export function assignCustomerPendingSubscriptionByStaff(
  state: LifeGymDatabaseState,
  input: {
    staffId: string;
    customerUid: string;
    beneficiaryType?: 'self' | 'dependent';
    dependentId?: string;
    planCategory: 'gym' | 'martial_arts';
    planId: string;
    selectedSportProgramId?: string;
    referenceDateISO?: string;
  }
): { ok: boolean; error?: string; request?: SubscriptionRequest } {
  const staff = state.staffProfiles.find((s) => s.id === input.staffId && s.active);
  if (!staff || !hasStaffPermission(staff.roleCode, 'manage_customers')) {
    return { ok: false, error: 'ليس لديك صلاحية إضافة اشتراك للعميل' };
  }

  const customer = state.customerProfiles.find((c) => c.uid === input.customerUid);
  if (!customer) {
    return { ok: false, error: 'ملف العميل غير موجود' };
  }

  const beneficiaryType = input.beneficiaryType || 'self';
  let beneficiaryId = customer.uid;
  let beneficiaryName = customer.fullName;
  let beneficiaryDobGregorian = customer.birthDateGregorian;

  if (beneficiaryType === 'dependent' && input.dependentId) {
    const dep = state.customerDependents.find(
      (d) => d.id === input.dependentId && d.guardianUid === customer.uid
    );
    if (!dep) {
      return { ok: false, error: 'ملف الطفل غير موجود' };
    }
    beneficiaryId = dep.id;
    beneficiaryName = dep.fullName;
    beneficiaryDobGregorian = dep.birthDateGregorian;
  }

  const nowIso = new Date().toISOString();

  if (input.planCategory === 'gym') {
    const plan = state.gymPlans.find((p) => p.id === input.planId) || state.gymPlans[0];
    if (!plan) return { ok: false, error: 'باقة الجيم المختارة غير موجودة' };

    const request: SubscriptionRequest = {
      id: `req_staff_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      requestNumber: `REQ-GYM-${Math.floor(1000 + Math.random() * 9000)}`,
      requesterUid: customer.uid,
      requesterName: customer.fullName,
      requesterPhone: customer.phone,
      beneficiaryType,
      beneficiaryId,
      beneficiaryName,
      beneficiaryBirthDateGregorian: beneficiaryDobGregorian,
      planCategory: 'gym',
      planId: plan.id,
      planName: plan.name,
      amountSar: plan.priceSar,
      requestStatus: 'pending_review',
      paymentStatus: 'unverified',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.subscriptionRequests.unshift(request);
    return { ok: true, request };
  } else {
    const plan = state.sportsPlans.find((p) => p.id === input.planId) || state.sportsPlans[0];
    if (!plan) return { ok: false, error: 'باقة الألعاب القتالية المختارة غير موجودة' };

    const maxAge = plan.maxAgeYears || state.cmsContent.maxMartialArtsAgeDefault || 25;
    const ageCheck = checkMartialArtsAgeEligibility(
      beneficiaryDobGregorian,
      maxAge,
      input.referenceDateISO
    );
    if (!ageCheck.eligible) {
      return { ok: false, error: ageCheck.reason };
    }

    const sportProgram =
      state.sportsPrograms.find((sp) => sp.id === input.selectedSportProgramId) ||
      state.sportsPrograms[0];

    const request: SubscriptionRequest = {
      id: `req_staff_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      requestNumber: `REQ-MA-${Math.floor(1000 + Math.random() * 9000)}`,
      requesterUid: customer.uid,
      requesterName: customer.fullName,
      requesterPhone: customer.phone,
      beneficiaryType,
      beneficiaryId,
      beneficiaryName,
      beneficiaryBirthDateGregorian: beneficiaryDobGregorian,
      planCategory: 'martial_arts',
      planId: plan.id,
      planName: plan.name,
      selectedSportProgramId: sportProgram.id,
      selectedSportName: sportProgram.nameAr,
      amountSar: plan.priceSar,
      requestStatus: 'pending_review',
      paymentStatus: 'unverified',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.subscriptionRequests.unshift(request);
    return { ok: true, request };
  }
}

