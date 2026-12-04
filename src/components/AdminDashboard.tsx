import { GymEntryRecords } from './GymEntryRecords.tsx';
import { GymEntryScanner } from './GymEntryScanner.tsx';
import React, { useState, useEffect } from 'react';
import { useLifeGym } from '../context/LifeGymContext.tsx';
import {
  LifeGymLogo,
  LifeGymSelect,
  LifeGymNumberStepper,
  UnifiedSubscriptionTimelineBar,
  SubscriptionPriceBadge,
  OfferPeriodBadge,
  SocialMediaIconsBar,
} from './BrandVisuals.tsx';
import {
  SaudiPhoneInput,
  SaudiNationalIdInput,
  BirthDateInput,
} from './SaudiInputs.tsx';
import {
  calculateMembershipDayMetrics,
  hasStaffPermission,
  ROLE_PERMISSIONS_MAP,
  type CustomerProfile,
  type SessionBalanceType,
  type OfferDisplayMode,
} from '../lib/domainEngine.ts';
import {
  calculateExactAgeYears,
  getRiyadhTodayISO,
  type CalendarType,
} from '../lib/validators.ts';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  LayoutDashboard,
  Users,
  Dumbbell,
  Shield,
  FileText,
  CreditCard,
  Package,
  Globe,
  BarChart3,
  Bell,
  UserCog,
  History,
  Settings,
  Search,
  UserPlus,
  CheckCircle2,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  CalendarPlus,
  Snowflake,
  RefreshCw,
  MessageCircle,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ArrowRight,
  UserCheck,
  Smartphone,
  IdCard,
  AlertTriangle,
  LayoutGrid,
  Table as TableIcon,
  Pin,
  Menu,
  X,
  ChevronDown,
  Archive,
  ArchiveRestore,
} from 'lucide-react';

type AdminMainTab =
  | 'dashboard'
  | 'customers'
  | 'gym_memberships'
  | 'martial_arts'
  | 'requests'
  | 'plans'
  | 'cms'
  | 'inquiries'
  | 'reports'
  | 'notifications'
  | 'staff_rbac'
  | 'audit_logs'
  | 'settings';

type MartialArtsSubTab = 'attendance_checkin' | 'session_logs';

export type AdminCollectionViewMode = 'table' | 'cards';

const STAFF_VIEW_PREFS_STORAGE_KEY = 'lifegym_staff_default_view_mode_v1';

export const AdminDashboard: React.FC = () => {
  const {
    state,
    activeStaff,
    activeStaffId,
    setActiveStaffId,
    setViewMode,
    setAuthModalOpen,
    setPendingOtpEmail,
    handleStaffCreateCustomer,
    handleArchiveCustomer,
    handleStaffAssignSubscription,
    handleReviewRequest,
    handleRecordAttendance,
    handleReverseAttendance,
    handleMembershipOperation,
    handleUpdateCmsAndPlans,
    pushToast,
  } = useLifeGym();

  const [mainTab, setMainTab] = useState<AdminMainTab>('dashboard');
  const [maSubTab, setMaSubTab] = useState<MartialArtsSubTab>('attendance_checkin');
  const [customersSubTab, setCustomersSubTab] = useState<'new_unactivated' | 'archived'>('new_unactivated');
  const [archivingCustomerTarget, setArchivingCustomerTarget] = useState<{
    customer: CustomerProfile;
    nextArchivedState: boolean;
  } | null>(null);
  const [staffAssignCategory, setStaffAssignCategory] = useState<'gym' | 'martial_arts'>('gym');
  const [staffAssignPlanId, setStaffAssignPlanId] = useState<string>('gym_plan_3m');
  const [staffAssignSportProgramId, setStaffAssignSportProgramId] = useState<string>('prog_kickboxing');
  const [pendingActivationDates, setPendingActivationDates] = useState<Record<string, string>>({});
  const [expandedCardContentPlanId, setExpandedCardContentPlanId] = useState<string | null>(null);

  // Per-Staff Default View Mode Preferences (persisted per staff user in localStorage)
  const [staffDefaultViewPrefs, setStaffDefaultViewPrefs] = useState<
    Record<string, AdminCollectionViewMode>
  >(() => {
    try {
      const raw = localStorage.getItem(STAFF_VIEW_PREFS_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore storage errors
    }
    return {
      stf_01: 'cards',
      staff_admin_1: 'cards',
      staff_reception_1: 'cards',
      staff_finance_1: 'table',
    };
  });

  const [currentViewMode, setCurrentViewMode] = useState<AdminCollectionViewMode>(
    () => staffDefaultViewPrefs[activeStaffId] || 'cards'
  );

  // Sync current view mode whenever the active staff member changes in the top bar
  useEffect(() => {
    const preferred = staffDefaultViewPrefs[activeStaffId] || 'cards';
    setCurrentViewMode(preferred);
  }, [activeStaffId, staffDefaultViewPrefs]);

  const handleSaveDefaultViewForCurrentStaff = (mode: AdminCollectionViewMode) => {
    const updated = {
      ...staffDefaultViewPrefs,
      [activeStaffId]: mode,
    };
    setStaffDefaultViewPrefs(updated);
    setCurrentViewMode(mode);
    try {
      localStorage.setItem(STAFF_VIEW_PREFS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
    pushToast(
      'success',
      `تم تثبيت وضع العرض (${mode === 'cards' ? 'البطاقات' : 'الجدول'}) كوضع افتراضي لحساب ${
        activeStaff?.fullName || 'الموظف'
      }`
    );
  };

  // 1. Attendance Check-In Screen State ("تسجيل الحضور") — Starts empty (search box only)
  const [searchPhoneQuery, setSearchPhoneQuery] = useState('');
  const [selectedCustomerForCheckinUid, setSelectedCustomerForCheckinUid] = useState<string>('');
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState<string>('');
  const [identityConfirmed, setIdentityConfirmed] = useState<boolean>(true);
  const [checkinMessage, setCheckinMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const canViewSessionLogsAndReverse = activeStaff
    ? hasStaffPermission(activeStaff.roleCode, 'reverse_attendance')
    : false;

  useEffect(() => {
    if (maSubTab === 'session_logs' && !canViewSessionLogsAndReverse) {
      setMaSubTab('attendance_checkin');
    }
  }, [maSubTab, canViewSessionLogsAndReverse]);

  // 2. Reversal Modal State
  const [reversingAttendanceId, setReversingAttendanceId] = useState<string | null>(null);
  const [reversalReason, setReversalReason] = useState('');

  // 3. Staff Manual Customer Creation Modal State
  const [showStaffAddCustomerModal, setShowStaffAddCustomerModal] = useState(false);
  const [staffCustName, setStaffCustName] = useState('');
  const [staffCustNationalId, setStaffCustNationalId] = useState('');
  const [staffCustEmail, setStaffCustEmail] = useState('');
  const [staffCustPhone, setStaffCustPhone] = useState('');
  const [staffCustCal, setStaffCustCal] = useState<CalendarType>('gregorian');
  const [staffCustDob, setStaffCustDob] = useState('15/04/1994');
  const [staffCustErr, setStaffCustErr] = useState<string | null>(null);

  // 4. Customer 360 Profile & Subscriptions Dossier Page/Modal (Opened via clicking Membership Number or "عرض التفاصيل")
  const [selectedCustomerProfile, setSelectedCustomerProfile] = useState<CustomerProfile | null>(
    null
  );
  const [highlightedMembershipId, setHighlightedMembershipId] = useState<string | null>(null);

  // 5. Membership Operation Modal (Extend by Month/Package, Renew by Month/Package, Pause, Freeze)
  const [opModalTarget, setOpModalTarget] = useState<{
    category: 'gym' | 'martial_arts';
    membershipId: string;
    membershipNumber: string;
    beneficiaryName: string;
    isExpired: boolean;
    currentPlanName: string;
  } | null>(null);
  const [opType, setOpType] = useState<
    'extend' | 'renew' | 'pause' | 'resume' | 'freeze' | 'unfreeze' | 'bonus_days'
  >('extend');
  const [opDays, setOpDays] = useState<number>(7);
  const [opSelectedPlanId, setOpSelectedPlanId] = useState<string>('gym_plan_3m');
  const [opMonths, setOpMonths] = useState<number>(3);
  const [opReason, setOpReason] = useState<string>('');

  // 6. Reject Request Modal & Request Details Modal State
  const [rejectingRequestId, setRejectingRequestId] = useState<string | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState('');
  const [selectedRequestIdForDetails, setSelectedRequestIdForDetails] = useState<string | null>(
    null
  );

  // 7. CMS & Plans Local Draft States (Saved ONLY when clicking explicit Save button)
  const [cmsDraft, setCmsDraft] = useState(state.cmsContent);
  const [gymPlansDraft, setGymPlansDraft] = useState(state.gymPlans);
  const [sportsPlansDraft, setSportsPlansDraft] = useState(state.sportsPlans);
  const [newFeatureTitle, setNewFeatureTitle] = useState('');
  const [newFeatureDesc, setNewFeatureDesc] = useState('');

  useEffect(() => {
    setCmsDraft(state.cmsContent);
  }, [state.cmsContent]);

  useEffect(() => {
    setGymPlansDraft(state.gymPlans);
  }, [state.gymPlans]);

  useEffect(() => {
    setSportsPlansDraft(state.sportsPlans);
  }, [state.sportsPlans]);

  if (!activeStaff) return null;

  const todayISO = getRiyadhTodayISO();

  // Helper to open Customer Detail & Subscriptions File when clicking any Membership Number or Customer Details
  const openCustomerDossier = (customerUid?: string, focusMembershipId?: string) => {
    const profile =
      state.customerProfiles.find((c) => c.uid === customerUid) || state.customerProfiles[0];
    if (profile) {
      setSelectedCustomerProfile(profile);
      setHighlightedMembershipId(focusMembershipId || null);
    }
  };

  // Helper to trigger one of the 4 ordered action buttons: تمديد - تجديد - إيقاف - تجميد
  const openOrderedMembershipAction = (
    category: 'gym' | 'martial_arts',
    membershipId: string,
    membershipNumber: string,
    beneficiaryName: string,
    action: 'extend' | 'renew' | 'pause' | 'resume' | 'freeze' | 'unfreeze'
  ) => {
    const gymMem =
      category === 'gym' ? state.gymMemberships.find((m) => m.id === membershipId) : undefined;
    const spMem =
      category === 'martial_arts'
        ? state.sportsMemberships.find((m) => m.id === membershipId)
        : undefined;
    const targetMem = gymMem || spMem;
    const isExpired = targetMem
      ? targetMem.status === 'expired' ||
        calculateMembershipDayMetrics(targetMem.startDate, targetMem.endDate, todayISO)
          .isExpiredByDate
      : false;

    const availablePlans =
      category === 'gym'
        ? state.gymPlans.filter((p) => p.isPublished !== false)
        : state.sportsPlans.filter((p) => p.isPublished !== false);
    const defaultPlan =
      availablePlans.find((p) => p.id === targetMem?.planId) || availablePlans[0];

    setOpModalTarget({
      category,
      membershipId,
      membershipNumber,
      beneficiaryName,
      isExpired,
      currentPlanName: targetMem?.planName || '',
    });
    setOpType(action);
    if (defaultPlan) {
      setOpSelectedPlanId(defaultPlan.id);
      setOpMonths(defaultPlan.durationMonths);
    }
    setOpDays(7);
    setOpReason('');
  };

  // Render the 4 separate action buttons in strict order: تمديد - تجديد - إيقاف - تجميد
  const renderFourOrderedMembershipButtons = (
    category: 'gym' | 'martial_arts',
    mem: {
      id: string;
      membershipNumber: string;
      beneficiaryName: string;
      status: string;
    },
    compact = false,
    fullWidth = false,
    cardGrid2x2 = false
  ) => {
    const btnSizing = cardGrid2x2
      ? 'w-full py-2 px-2 text-xs justify-center'
      : fullWidth
      ? 'w-full py-2.5 px-4 text-xs sm:text-sm justify-center'
      : compact
      ? 'px-2.5 py-1.5 text-[11px] justify-center'
      : 'px-3.5 py-2 text-xs justify-center';
    const containerClass = cardGrid2x2
      ? 'grid grid-cols-2 gap-2 w-full'
      : fullWidth
      ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full'
      : 'flex flex-wrap items-center gap-1.5';

    return (
      <div className={containerClass}>
        {/* 1. تمديد */}
        <button
          type="button"
          onClick={() =>
            openOrderedMembershipAction(
              category,
              mem.id,
              mem.membershipNumber,
              mem.beneficiaryName,
              'extend'
            )
          }
          className={`${btnSizing} rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap`}
        >
          <CalendarPlus className="w-4 h-4 shrink-0" />
          <span>تمديد</span>
        </button>

        {/* 2. تجديد */}
        <button
          type="button"
          onClick={() =>
            openOrderedMembershipAction(
              category,
              mem.id,
              mem.membershipNumber,
              mem.beneficiaryName,
              'renew'
            )
          }
          className={`${btnSizing} rounded-xl bg-[#18261C] hover:bg-[#39A751] text-[#39A751] hover:text-[#0A0D0B] border border-[#39A751]/60 font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap`}
        >
          <RefreshCw className="w-4 h-4 shrink-0" />
          <span>تجديد</span>
        </button>

        {/* 3. إيقاف */}
        <button
          type="button"
          onClick={() =>
            openOrderedMembershipAction(
              category,
              mem.id,
              mem.membershipNumber,
              mem.beneficiaryName,
              mem.status === 'paused' ? 'resume' : 'pause'
            )
          }
          className={`${btnSizing} rounded-xl bg-[#202A23] hover:bg-amber-500 hover:text-[#0A0D0B] text-amber-400 border border-[#334238] font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap`}
        >
          {mem.status === 'paused' ? (
            <>
              <PlayCircle className="w-4 h-4 shrink-0" />
              <span>استئناف</span>
            </>
          ) : (
            <>
              <PauseCircle className="w-4 h-4 shrink-0" />
              <span>إيقاف</span>
            </>
          )}
        </button>

        {/* 4. تجميد */}
        <button
          type="button"
          onClick={() =>
            openOrderedMembershipAction(
              category,
              mem.id,
              mem.membershipNumber,
              mem.beneficiaryName,
              mem.status === 'frozen' ? 'unfreeze' : 'freeze'
            )
          }
          className={`${btnSizing} rounded-xl bg-[#202A23] hover:bg-sky-500 hover:text-[#0A0D0B] text-sky-400 border border-[#334238] font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap`}
        >
          <Snowflake className="w-4 h-4 shrink-0" />
          <span>{mem.status === 'frozen' ? 'فك التجميد' : 'تجميد'}</span>
        </button>
      </div>
    );
  };

  // Reusable View Mode Switcher + Per-Staff Default Preference Toolbar
  const renderViewModeToolbar = (sectionLabel: string) => {
    const staffDefault = staffDefaultViewPrefs[activeStaffId] || 'table';
    const isCurrentPinned = staffDefault === currentViewMode;

    return (
      <div className="flex flex-wrap items-center gap-2 bg-[#18261C] border border-[#334238] p-1.5 rounded-2xl">
        <span className="text-[11px] text-[#A6B5AA] px-2 font-bold">
          طريقة عرض {sectionLabel}:
        </span>
        <button
          type="button"
          onClick={() => setCurrentViewMode('table')}
          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
            currentViewMode === 'table'
              ? 'bg-[#39A751] text-[#0A0D0B]'
              : 'text-[#A6B5AA] hover:text-white hover:bg-[#202A23]'
          }`}
        >
          <TableIcon className="w-3.5 h-3.5" />
          <span>عرض الجدول</span>
        </button>
        <button
          type="button"
          onClick={() => setCurrentViewMode('cards')}
          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
            currentViewMode === 'cards'
              ? 'bg-[#39A751] text-[#0A0D0B]'
              : 'text-[#A6B5AA] hover:text-white hover:bg-[#202A23]'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>عرض البطاقات</span>
        </button>
        <button
          type="button"
          onClick={() => handleSaveDefaultViewForCurrentStaff(currentViewMode)}
          title="تثبيت طريقة العرض الحالية كوضع افتراضي خاص بحسابك في لوحة التحكم"
          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border transition-colors ${
            isCurrentPinned
              ? 'bg-[#202A23] border-[#39A751]/60 text-[#39A751]'
              : 'bg-[#0A0D0B] border-[#334238] text-[#A6B5AA] hover:border-[#39A751] hover:text-white'
          }`}
        >
          <Pin className="w-3.5 h-3.5" />
          <span>
            {isCurrentPinned
              ? `مثبت كافتراضي لـ ${activeStaff.fullName.split(' ')[0]}`
              : 'تثبيت كوضع افتراضي لحسابي'}
          </span>
        </button>
      </div>
    );
  };

  // Compute Top 8 KPIs (Section 18)
  const totalCustomers = state.customerProfiles.length;
  const activeGymCount = state.gymMemberships.filter((m) => m.status === 'active').length;
  const activeSportsCount = state.sportsMemberships.filter((m) => m.status === 'active').length;
  const subscribedChildrenCount = state.customerDependents.length;
  const pendingRequestsCount = state.subscriptionRequests.filter(
    (r) => r.requestStatus === 'pending_review'
  ).length;
  const newSubscriptionsCount =
    state.gymMemberships.length + state.sportsMemberships.length;

  // Expiring Memberships <= 15 days (Section 21 — includes both Gym & Martial Arts)
  const expiringMembershipsReport = [
    ...state.gymMemberships.map((m) => {
      const owner = state.customerProfiles.find((c) => c.uid === m.customerUid);
      const metrics = calculateMembershipDayMetrics(m.startDate, m.endDate, todayISO);
      return {
        id: m.id,
        membershipType: 'gym' as const,
        rawMembership: m,
        membershipNumber: m.membershipNumber,
        accountOwnerUid: m.customerUid,
        accountOwnerName: owner?.fullName || m.beneficiaryName,
        beneficiaryName: m.beneficiaryName,
        categoryLabel: `جيم — ${m.planName}`,
        planName: m.planName,
        paidPrice: m.pricePaidSar ?? m.planSnapshot.priceSar,
        previousPrice: m.planSnapshot.previousPriceSar,
        phone: owner?.phone || '+966554155728',
        nationalId: owner?.nationalId || '—',
        startDate: m.startDate,
        endDate: m.endDate,
        totalDays: metrics.totalDays,
        remainingDays: metrics.remainingDays,
        completionPercentage: metrics.completionPercentage,
        status: m.status,
        lastActionBadge: m.lastActionBadge,
        isExpiringSoon: metrics.remainingDays <= 15 && m.status === 'active',
        customerProfile: owner,
      };
    }),
    ...state.sportsMemberships.map((m) => {
      const owner = state.customerProfiles.find((c) => c.uid === m.accountOwnerUid);
      const metrics = calculateMembershipDayMetrics(m.startDate, m.endDate, todayISO);
      return {
        id: m.id,
        membershipType: 'martial_arts' as const,
        rawMembership: m,
        membershipNumber: m.membershipNumber,
        accountOwnerUid: m.accountOwnerUid,
        accountOwnerName: owner?.fullName || m.guardianName || m.beneficiaryName,
        beneficiaryName: m.beneficiaryName,
        categoryLabel: `ألعاب قتالية — ${m.selectedSportName}`,
        planName: `${m.selectedSportName} (${m.planName})`,
        paidPrice: m.pricePaidSar ?? m.planSnapshot.priceSar,
        previousPrice: m.planSnapshot.previousPriceSar,
        phone: owner?.phone || '+966554155728',
        nationalId: owner?.nationalId || '—',
        startDate: m.startDate,
        endDate: m.endDate,
        totalDays: metrics.totalDays,
        remainingDays: metrics.remainingDays,
        completionPercentage: metrics.completionPercentage,
        status: m.status,
        lastActionBadge: m.lastActionBadge,
        isExpiringSoon: metrics.remainingDays <= 15 && m.status === 'active',
        customerProfile: owner,
      };
    }),
  ].filter((item) => item.isExpiringSoon);

  const todayRecordedSessionsCount = state.sportsAttendance.filter(
    (a) => a.attendanceDate === todayISO && a.status === 'present'
  ).length;

  // Search Account by Phone for Attendance Check-in (Section 16)
  const cleanSearchDigits = searchPhoneQuery.replace(/\D/g, '').replace(/^966/, '').replace(/^0/, '');
  const matchingCustomersForAttendance =
    cleanSearchDigits.length >= 3 || searchPhoneQuery.trim().length >= 2
      ? state.customerProfiles.filter(
          (c) =>
            (cleanSearchDigits.length >= 3 && c.phone.includes(cleanSearchDigits)) ||
            c.fullName.includes(searchPhoneQuery.trim())
        )
      : [];

  const matchedCustomerAccount = selectedCustomerForCheckinUid
    ? state.customerProfiles.find((c) => c.uid === selectedCustomerForCheckinUid)
    : undefined;

  // Persons linked to the selected customer's phone number (Customer + All Linked Accounts & Dependents)
  const linkedPersonsForAttendance = matchedCustomerAccount
    ? [
        ...state.customerProfiles
          .filter(
            (c) =>
              c.uid === matchedCustomerAccount.uid ||
              c.phone === matchedCustomerAccount.phone
          )
          .map((c) => ({
            id: c.uid,
            name: c.fullName,
            roleLabel:
              c.uid === matchedCustomerAccount.uid
                ? 'صاحب الحساب الأساسي'
                : 'حساب مرتبط بنفس رقم الجوال',
            age: calculateExactAgeYears(c.birthDateGregorian),
          })),
        ...state.customerDependents
          .filter(
            (d) =>
              d.guardianUid === matchedCustomerAccount.uid ||
              d.linkedAccountUid === matchedCustomerAccount.uid
          )
          .map((d) => ({
            id: d.id,
            name: d.fullName,
            roleLabel: `طفل / تابع (${d.relationship})`,
            age: calculateExactAgeYears(d.birthDateGregorian),
          })),
      ]
    : [];

  const selectedBeneficiaryMembership = selectedBeneficiaryId
    ? state.sportsMemberships.find((m) => m.beneficiaryId === selectedBeneficiaryId)
    : undefined;

  const sidebarItems: { id: AdminMainTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard className="w-5 h-5 shrink-0" /> },
    { id: 'customers', label: 'العملاء الجدد', icon: <Users className="w-5 h-5 shrink-0" /> },
    {
      id: 'gym_memberships',
      label: 'عملاء واشتراكات الجيم',
      icon: <Dumbbell className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'martial_arts',
      label: 'الألعاب القتالية',
      icon: <Shield className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'requests',
      label: 'طلبات الاشتراك',
      icon: <FileText className="w-5 h-5 shrink-0" />,
    },
    { id: 'plans', label: 'إدارة الباقات', icon: <Package className="w-5 h-5 shrink-0" /> },
    { id: 'cms', label: 'إدارة الموقع', icon: <Globe className="w-5 h-5 shrink-0" /> },
    {
      id: 'inquiries',
      label: 'استفسارات العملاء',
      icon: <MessageCircle className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'reports',
      label: 'التقارير',
      icon: <BarChart3 className="w-5 h-5 shrink-0" />,
    },
    { id: 'notifications', label: 'الإشعارات', icon: <Bell className="w-5 h-5 shrink-0" /> },
    { id: 'staff_rbac', label: 'الموظفون والصلاحيات', icon: <UserCog className="w-5 h-5 shrink-0" /> },
    { id: 'audit_logs', label: 'سجل العمليات', icon: <History className="w-5 h-5 shrink-0" /> },
    { id: 'settings', label: 'الإعدادات', icon: <Settings className="w-5 h-5 shrink-0" /> },
  ];

  const chartData = [
    { name: 'الجيم النشط', count: activeGymCount },
    { name: 'الألعاب القتالية', count: activeSportsCount },
    { name: 'الأطفال المشتركون', count: subscribedChildrenCount },
    { name: 'حصص اليوم', count: todayRecordedSessionsCount },
  ];

  const confirmedRevenueTotal = state.subscriptionRequests
    .filter((r) => r.paymentStatus === 'verified' && r.requestStatus === 'approved')
    .reduce((sum, r) => sum + r.amountSar, 0);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const [sidebarHoverTooltip, setSidebarHoverTooltip] = useState<{
    label: string;
    x: number;
    y: number;
  } | null>(null);

  const updateSidebarTooltip = (
    e: React.MouseEvent<HTMLButtonElement>,
    label: string
  ) => {
    if (isSidebarExpanded) {
      setSidebarHoverTooltip(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left - 12;
    const y = rect.top + rect.height / 2;
    setSidebarHoverTooltip({ label, x, y });
  };

  const currentActiveTabItem =
    sidebarItems.find((i) => i.id === mainTab) || sidebarItems[0];

  return (
    <div className="h-[100dvh] max-h-[100dvh] overflow-hidden bg-[#0A0D0B] text-white lifegym-layout-shell p-3 sm:p-4 gap-3 sm:gap-4">
      {/* Custom Themed Hover Tooltip for Collapsed Sidebar Icons */}
      {!isSidebarExpanded && sidebarHoverTooltip && (
        <div
          role="tooltip"
          style={{
            top: `${sidebarHoverTooltip.y}px`,
            left: `${Math.max(12, sidebarHoverTooltip.x)}px`,
            transform: 'translate(-100%, -50%)',
          }}
          className="fixed z-50 pointer-events-none px-3.5 py-2 rounded-xl bg-[#18261C] border border-[#39A751] text-white shadow-[0_10px_28px_rgba(0,0,0,0.75)] flex items-center gap-2 whitespace-nowrap"
        >
          <span className="w-2 h-2 rounded-full bg-[#39A751] shrink-0" />
          <span className="text-xs font-extrabold">{sidebarHoverTooltip.label}</span>
        </div>
      )}

      {/* Top Bar + Collapsible Dropdown Menu for Mobile Portrait & Tablet Portrait ONLY */}
      <div className="lifegym-mobile-topbar relative z-30">
        <div className="rounded-3xl bg-[#1B251E] border border-[#334238] px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <LifeGymLogo compact />
            <div className="h-6 w-px bg-[#334238] shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] text-[#39A751] font-bold truncate">
                لوحة الإدارة · {activeStaff.fullName}
              </div>
              <div className="text-xs sm:text-sm font-black text-white truncate flex items-center gap-1.5">
                <span className="text-[#39A751] shrink-0">{currentActiveTabItem.icon}</span>
                <span className="truncate">{currentActiveTabItem.label}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="فتح أو إغلاق القائمة المنسدلة"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className={`px-3.5 py-2.5 rounded-2xl border font-extrabold text-xs flex items-center gap-2 shrink-0 transition-colors ${
              mobileMenuOpen
                ? 'bg-[#39A751] text-[#0A0D0B] border-[#39A751]'
                : 'bg-[#18261C] text-white border-[#334238] hover:border-[#39A751]'
            }`}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4 text-[#39A751]" />}
            <span>القائمة</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${mobileMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="mt-2 rounded-3xl bg-[#1B251E] border border-[#39A751]/60 p-4 shadow-2xl space-y-4">
            <div className="p-3 rounded-2xl bg-[#18261C] border border-[#334238] flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-[#39A751] font-bold">لوحة إدارة الموظفين RBAC</div>
                <div className="text-xs font-black text-white mt-0.5">{activeStaff.fullName}</div>
              </div>
              <div className="text-[11px] text-[#A6B5AA]">الدور: {activeStaff.roleTitleAr}</div>
            </div>

            <nav aria-label="القائمة المنسدلة للوحة الإدارة" className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {sidebarItems.map((item) => {
                const active = mainTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMainTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2.5 transition-colors ${
                      active
                        ? 'bg-[#39A751] text-[#0A0D0B]'
                        : 'bg-[#18261C]/60 text-white hover:bg-[#202A23] hover:text-[#39A751]'
                    }`}
                  >
                    {item.icon}
                    <span className="whitespace-nowrap">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-3 border-t border-[#334238]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setViewMode('public');
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-[#18261C] hover:bg-[#334238] text-xs font-bold text-[#A6B5AA] hover:text-white flex items-center justify-center gap-2"
              >
                <ArrowRight className="w-4 h-4 text-[#39A751]" />
                <span>الموقع الإلكتروني العام</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Fixed/Sticky Right Sidebar with Internal Scroll (Laptop, Tablet Landscape, and Mobile Landscape) */}
      <aside
        className={`lifegym-sidebar-desktop shrink-0 rounded-3xl bg-[#1B251E] border border-[#334238] flex-col justify-between transition-all duration-300 ${
          isSidebarExpanded ? 'w-64 lg:w-72 p-3' : 'w-[76px] px-2.5 py-3'
        }`}
      >
        {/* Top Header:
            - When Expanded: Logo on right, Toggle button beside it on left
            - When Collapsed: Toggle button at the very top (same w-11 h-11 size & border without glow), Logo directly below it */}
        {isSidebarExpanded ? (
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#334238] shrink-0">
            <LifeGymLogo />
            <button
              type="button"
              aria-label="طي القائمة الجانبية"
              aria-expanded={true}
              onClick={() => {
                setIsSidebarExpanded(false);
                setSidebarHoverTooltip(null);
              }}
              title="طي القائمة الجانبية"
              className="w-11 h-11 rounded-2xl bg-[#18261C] border border-[#39A751]/60 text-[#39A751] hover:bg-[#202A23] hover:border-[#39A751] flex items-center justify-center shrink-0 transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5 pb-2 border-b border-[#334238] shrink-0">
            <button
              type="button"
              aria-label="فتح القائمة الجانبية"
              aria-expanded={false}
              onClick={() => {
                setIsSidebarExpanded(true);
                setSidebarHoverTooltip(null);
              }}
              title="فتح القائمة الجانبية"
              className="w-11 h-11 rounded-2xl bg-[#18261C] border border-[#39A751]/60 text-[#39A751] hover:bg-[#202A23] hover:border-[#39A751] flex items-center justify-center shrink-0 transition-all"
            >
              <Menu className="w-5 h-5" />
            </button>
            <LifeGymLogo compact />
          </div>
        )}

        {/* Staff RBAC Badge (Shown when expanded) */}
        {isSidebarExpanded && (
          <div className="mt-2 p-2.5 rounded-2xl bg-[#18261C] border border-[#334238] shrink-0">
            <div className="text-[11px] text-[#39A751] font-bold">لوحة إدارة الموظفين RBAC</div>
            <div className="text-sm font-black text-white mt-0.5 truncate">
              {activeStaff.fullName}
            </div>
            <div className="text-xs text-[#A6B5AA] mt-0.5">الدور: {activeStaff.roleTitleAr}</div>
          </div>
        )}

        {/* Internally Scrollable Navigation List (Hidden scrollbar when collapsed, mouse scroll active) */}
        <nav
          aria-label="قائمة لوحة الإدارة"
          className={`${
            isSidebarExpanded ? 'lifegym-sidebar-scroll' : 'lifegym-sidebar-scroll-collapsed'
          } mt-2 space-y-1.5 py-0.5 px-0.5`}
          onScroll={() => setSidebarHoverTooltip(null)}
        >
          {sidebarItems.map((item) => {
            const active = mainTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                onClick={() => {
                  setMainTab(item.id);
                  setIsSidebarExpanded(false);
                  setSidebarHoverTooltip(null);
                }}
                onMouseEnter={(e) => updateSidebarTooltip(e, item.label)}
                onMouseLeave={() => setSidebarHoverTooltip(null)}
                className={
                  isSidebarExpanded
                    ? `w-full rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 p-1 border transition-all ${
                        active
                          ? 'bg-[#39A751] text-[#0A0D0B] border-[#39A751]'
                          : 'bg-[#18261C]/60 text-white border-[#39A751]/50 hover:bg-[#202A23] hover:border-[#39A751] hover:text-[#39A751]'
                      }`
                    : `w-11 h-11 mx-auto rounded-2xl flex items-center justify-center shrink-0 border transition-all ${
                        active
                          ? 'bg-[#39A751] text-[#0A0D0B] border-[#39A751]'
                          : 'bg-[#18261C] text-white border-[#39A751]/60 hover:border-[#39A751] hover:text-[#39A751]'
                      }`
                }
              >
                {isSidebarExpanded ? (
                  <>
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
                        active
                          ? 'bg-[#0A0D0B]/15 text-[#0A0D0B] border-[#0A0D0B]/20'
                          : 'bg-[#18261C] text-white border-[#39A751]/60'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="whitespace-nowrap truncate">{item.label}</span>
                  </>
                ) : (
                  item.icon
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer Action: Back to Public Website */}
        <div className="pt-2 mt-2 border-t border-[#334238] shrink-0">
          <button
            type="button"
            aria-label="الموقع الإلكتروني العام"
            onClick={() => {
              setSidebarHoverTooltip(null);
              setViewMode('public');
            }}
            onMouseEnter={(e) => updateSidebarTooltip(e, 'الموقع الإلكتروني العام')}
            onMouseLeave={() => setSidebarHoverTooltip(null)}
            className={
              isSidebarExpanded
                ? 'w-full py-2 px-3 rounded-2xl bg-[#18261C] border border-[#39A751]/60 hover:border-[#39A751] hover:bg-[#334238] text-xs font-bold text-[#A6B5AA] hover:text-white flex items-center justify-center gap-2 transition-all'
                : 'w-11 h-11 mx-auto rounded-2xl bg-[#18261C] border border-[#39A751]/60 hover:border-[#39A751] text-[#39A751] flex items-center justify-center transition-all'
            }
          >
            <ArrowRight className="w-5 h-5 text-[#39A751] shrink-0" />
            {isSidebarExpanded && <span className="whitespace-nowrap">الموقع الإلكتروني العام</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Viewport (Fixed Header + Dedicated Inner Scrollable Tab Area) */}
      <div className="flex-1 flex flex-col gap-3 sm:gap-4 min-w-0 min-h-0 h-full overflow-hidden">
        {/* Elegant Top Header Bar (100% Fixed) */}
        <header className="shrink-0 rounded-3xl bg-[#1B251E] border border-[#334238] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-white">
              {sidebarItems.find((i) => i.id === mainTab)?.label} — LIFE GYM
            </h1>
            <p className="text-xs text-[#A6B5AA] tabular-nums">
              {todayISO}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {mainTab === 'dashboard' && (
              <button
                type="button"
                onClick={() => {
                  setMainTab('martial_arts');
                  setMaSubTab('attendance_checkin');
                }}
                className="px-4 py-2 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-extrabold whitespace-nowrap"
              >
                تسجيل حضور حصة تدريبية
              </button>
            )}

            <LifeGymSelect
              ariaLabel="تبديل الموظف النشط لاختبار الصلاحيات والوضع الافتراضي"
              value={activeStaffId}
              onChange={(val) => setActiveStaffId(val)}
              className="min-w-[240px]"
              options={state.staffProfiles.map((st) => ({
                value: st.id,
                label: st.fullName,
                sublabel: `الوضع المثبت: ${
                  (staffDefaultViewPrefs[st.id] || 'table') === 'cards'
                    ? 'عرض البطاقات'
                    : 'عرض الجدول'
                }`,
              }))}
            />
          </div>
        </header>

        {/* Dedicated Inner Scrollable Area for Active Tab Content Only */}
        <div className="lifegym-main-viewport-scroll space-y-4 pr-0.5 pb-2">
        {mainTab === 'dashboard' && activeStaff.active && hasStaffPermission(activeStaff.roleCode, 'record_attendance') && <><GymEntryScanner key={activeStaff.id} staffUid={activeStaff.uid} /><GymEntryRecords key={'records-'+activeStaff.id} staffUid={activeStaff.uid} /></> }
        {/* =========================================================
            TAB 1: DASHBOARD OVERVIEW (الرئيسية — بطاقات الإحصائيات ثابتة + العضويات القريبة من الانتهاء بعرض الصفحة مع سكرول داخلي فقط)
           ========================================================= */}
        {mainTab === 'dashboard' && (
          <div className="h-full flex flex-col gap-3.5 min-h-0 overflow-hidden">
            {/* 8 KPI Statistical Cards — Shown ONLY on the Dashboard (الرئيسية) tab & Fixed at Top */}
            <div className="lifegym-kpi-grid shrink-0">
              {[
                { label: 'إجمالي العملاء', value: totalCustomers },
                { label: 'الجيم النشط', value: activeGymCount },
                { label: 'الألعاب القتالية', value: activeSportsCount },
                { label: 'الأطفال المشتركون', value: subscribedChildrenCount },
                { label: 'الطلبات المعلقة', value: pendingRequestsCount },
                { label: 'الاشتراكات المفعلة', value: newSubscriptionsCount },
                { label: 'قريبة الانتهاء (≤15 يوم)', value: expiringMembershipsReport.length },
                { label: 'حصص مسجلة اليوم', value: todayRecordedSessionsCount },
              ].map((stat, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-[#1B251E] border border-[#334238] flex flex-col justify-between"
                >
                  <span className="text-xs text-[#A6B5AA] font-bold">{stat.label}</span>
                  <span className="text-2xl sm:text-3xl font-black text-[#39A751] tabular-nums mt-0.5">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Full-Width Expiring Memberships Card (Fixed Header + Dedicated Internal Scrollbar Only for Items) */}
            <div className="w-full flex-1 min-h-0 p-4 sm:p-5 rounded-3xl bg-[#1B251E] border border-[#334238] flex flex-col gap-3.5 overflow-hidden">
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#334238]">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-white">
                    العضويات القريبة من الانتهاء (≤ 15 يومًا)
                  </h2>
                  <p className="text-xs text-[#A6B5AA] mt-0.5">
                    يمكنك التبديل بين العرض الحالي وعرض البطاقات وتثبيت العرض المفضل كافتراضي لحسابك
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {renderViewModeToolbar('العضويات القريبة من الانتهاء')}
                  <button
                    type="button"
                    onClick={() => setMainTab('reports')}
                    className="px-3.5 py-2 rounded-xl bg-[#18261C] hover:bg-[#202A23] border border-[#39A751]/50 text-xs text-[#39A751] font-extrabold transition-colors"
                  >
                    عرض التقرير الكامل
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden lifegym-modal-scroll">
              {currentViewMode === 'table' ? (
                /* Current List / Row View */
                <div className="space-y-3">
                  {expiringMembershipsReport.map((exp) => (
                    <div
                      key={exp.id}
                      className="p-3.5 rounded-2xl bg-[#202A23] border border-[#334238] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCustomerDossier(exp.accountOwnerUid, exp.id)}
                            className="text-[11px] font-black text-[#39A751] hover:underline tabular-nums"
                          >
                            {exp.membershipNumber}
                          </button>
                          <span className="text-xs font-extrabold text-white">
                            {exp.beneficiaryName}
                          </span>
                          <SubscriptionPriceBadge
                            currentPrice={exp.paidPrice}
                            previousPrice={exp.previousPrice}
                          />
                        </div>
                        <div className="text-[11px] text-[#A6B5AA]">{exp.categoryLabel}</div>
                        <div className="text-[11px] text-[#A6B5AA] tabular-nums">
                          ينتهي في: {exp.endDate} · متبقي:{' '}
                          <strong className="text-amber-400">{exp.remainingDays} أيام</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openCustomerDossier(exp.accountOwnerUid, exp.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#18261C] hover:bg-[#39A751] hover:text-[#0A0D0B] text-white text-xs font-bold transition-colors"
                        >
                          عرض التفاصيل
                        </button>
                        <a
                          href={`https://wa.me/${exp.phone.replace('+', '')}?text=${encodeURIComponent(
                            `مرحباً ${exp.accountOwnerName}، نود تذكيركم بأن اشتراك (${exp.categoryLabel}) للمستفيد (${exp.beneficiaryName}) في نادي لايف جيم ينتهي خلال ${exp.remainingDays} أيام.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-[#18261C] border border-[#39A751]/50 hover:bg-[#39A751] hover:text-[#0A0D0B] text-[#39A751] text-xs font-bold flex items-center gap-1 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* Subscription Cards View (4 per row in Admin Dashboard; Only Details & WhatsApp on outer card) */
                <div className="lifegym-gym-memberships-grid">
                  {expiringMembershipsReport.map((exp) => (
                    <div
                      key={exp.id}
                      className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] hover:border-[#39A751]/70 flex flex-col justify-between gap-2.5 transition-all"
                    >
                      <div className="flex flex-col gap-2">
                        {/* Row 1: Membership Number & Status Pill (Locked Height) */}
                        <div className="h-6 flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => openCustomerDossier(exp.accountOwnerUid, exp.id)}
                            className="text-[11px] font-black text-[#39A751] hover:underline tabular-nums whitespace-nowrap"
                          >
                            {exp.membershipNumber}
                          </button>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg whitespace-nowrap bg-amber-950/60 text-amber-400 border border-amber-500/40">
                            قريب الانتهاء ({exp.remainingDays} ي)
                          </span>
                        </div>

                        {/* Row 2: Beneficiary Name (Locked Single-Line Height) */}
                        <div className="h-6 flex items-center">
                          <button
                            type="button"
                            onClick={() => openCustomerDossier(exp.accountOwnerUid, exp.id)}
                            className="text-sm font-black text-white hover:text-[#39A751] text-right truncate w-full"
                          >
                            {exp.beneficiaryName}
                          </button>
                        </div>

                        {/* Row 3: Plan Name & Price Before/After Discount (Locked Single-Line Height) */}
                        <div className="h-6 flex items-center justify-between gap-1.5 text-xs">
                          <span className="font-bold text-[#39A751] truncate">
                            {exp.planName}
                          </span>
                          <SubscriptionPriceBadge
                            currentPrice={exp.paidPrice}
                            previousPrice={exp.previousPrice}
                          />
                        </div>

                        {/* Row 4: Reserved Slot for Extra Badge — Stays Empty & Preserves Height When Absent */}
                        <div className="h-6 flex items-center">
                          {exp.lastActionBadge ? (
                            <span className="text-[10px] font-black text-[#39A751] bg-[#18261C] border border-[#39A751]/40 px-2 py-0.5 rounded-lg truncate">
                              {exp.lastActionBadge}
                            </span>
                          ) : (
                            <span aria-hidden="true" className="invisible text-[10px] px-2 py-0.5">
                              &nbsp;
                            </span>
                          )}
                        </div>

                        {/* Divider 1 + Phone & Iqama Boxes */}
                        <div className="space-y-1.5 pt-2.5 border-t border-[#334238]">
                          <div className="h-[52px] p-2 rounded-xl bg-[#18261C] border border-[#334238]/80 flex flex-col justify-center">
                            <div className="text-[10px] font-bold text-[#A6B5AA] leading-tight">
                              رقم الجوال
                            </div>
                            <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums mt-0.5">
                              <Smartphone className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                              <span dir="ltr" className="truncate">
                                {exp.phone}
                              </span>
                            </div>
                          </div>

                          <div className="h-[52px] p-2 rounded-xl bg-[#18261C] border border-[#334238]/80 flex flex-col justify-center">
                            <div className="text-[10px] font-bold text-[#A6B5AA] leading-tight">
                              رقم الإقامة
                            </div>
                            <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums mt-0.5">
                              <IdCard className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                              <span dir="ltr" className="truncate">
                                {exp.nationalId}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Divider 2 + Period & Remaining Days + Timeline Progress Bar */}
                        <div className="space-y-1.5 text-[11px] text-[#A6B5AA] pt-2.5 border-t border-[#334238] tabular-nums">
                          <div className="h-5 flex items-center justify-between">
                            <span>الفترة:</span>
                            <span className="text-white font-bold">
                              {exp.startDate} ← {exp.endDate}
                            </span>
                          </div>
                          <div className="h-5 flex items-center justify-between">
                            <span>المتبقي:</span>
                            <span className="text-amber-400 font-black">
                              {exp.remainingDays} يوم من {exp.totalDays}
                            </span>
                          </div>

                          {/* Mini Unified Progress Bar */}
                          <div className="w-full h-2 rounded-full bg-[#0A0D0B] border border-[#334238] overflow-hidden">
                            <div
                              className="h-full bg-[#39A751]"
                              style={{ width: `${exp.completionPercentage}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Outer Card Footer: ONLY "عرض التفاصيل" and "واتساب" */}
                      <div className="pt-2.5 border-t border-[#334238]">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => openCustomerDossier(exp.accountOwnerUid, exp.id)}
                            className="py-2 px-2.5 rounded-xl bg-[#18261C] hover:bg-[#39A751] hover:text-[#0A0D0B] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#39A751] group-hover:text-[#0A0D0B] shrink-0" />
                            <span className="truncate">عرض التفاصيل</span>
                          </button>
                          <a
                            href={`https://wa.me/${exp.phone.replace('+', '')}?text=${encodeURIComponent(
                              `مرحباً ${exp.accountOwnerName}، نود تذكيركم بأن اشتراك (${exp.categoryLabel}) للمستفيد (${exp.beneficiaryName}) في نادي لايف جيم ينتهي خلال ${exp.remainingDays} أيام.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-2 px-2.5 rounded-xl bg-[#18261C] border border-[#39A751]/50 hover:bg-[#39A751] hover:text-[#0A0D0B] text-[#39A751] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>واتساب</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 2: NEW CUSTOMERS & ARCHIVE (العملاء الجدد — الذين لم يتم تفعيل اشتراك لهم بعد + أرشيف العملاء)
           ========================================================= */}
        {mainTab === 'customers' && (() => {
          const isCustomerActivated = (uid: string) =>
            state.gymMemberships.some((m) => m.customerUid === uid) ||
            state.sportsMemberships.some(
              (m) => m.accountOwnerUid === uid || m.beneficiaryId === uid
            );

          const unactivatedNewCustomers = state.customerProfiles.filter(
            (c) => !c.isArchived && !isCustomerActivated(c.uid)
          );
          const archivedCustomers = state.customerProfiles.filter((c) => Boolean(c.isArchived));
          const displayedCustomers =
            customersSubTab === 'new_unactivated' ? unactivatedNewCustomers : archivedCustomers;

          return (
            <div className="p-4 sm:p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-5 min-w-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-black text-white">العملاء الجدد</h2>
                  <p className="text-xs text-[#A6B5AA] mt-0.5">
                    يظهر هنا العملاء الذين أنشأوا حسابات من الموقع أو تمت إضافتهم من لوحة التحكم ولم يتم تفعيل اشتراك لهم بعد. عند تفعيل الاشتراك ينتقل العميل فوراً إلى تبويب «عملاء واشتراكات الجيم».
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {renderViewModeToolbar('العملاء الجدد')}
                  <button
                    type="button"
                    onClick={() => {
                      setStaffCustErr(null);
                      setShowStaffAddCustomerModal(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-xs flex items-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>إضافة عميل جديد</span>
                  </button>
                </div>
              </div>

              {/* Sub-tabs inside Customers Page: New Unactivated Customers vs. Archived Customers */}
              <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-[#18261C] border border-[#334238]">
                <button
                  type="button"
                  onClick={() => setCustomersSubTab('new_unactivated')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-colors ${
                    customersSubTab === 'new_unactivated'
                      ? 'bg-[#39A751] text-[#0A0D0B]'
                      : 'text-[#A6B5AA] hover:text-white hover:bg-[#202A23]'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>العملاء الجدد ({unactivatedNewCustomers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomersSubTab('archived')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-colors ${
                    customersSubTab === 'archived'
                      ? 'bg-[#39A751] text-[#0A0D0B]'
                      : 'text-[#A6B5AA] hover:text-white hover:bg-[#202A23]'
                  }`}
                >
                  <Archive className="w-4 h-4" />
                  <span>أرشيف العملاء ({archivedCustomers.length})</span>
                </button>
              </div>

              {displayedCustomers.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#202A23] border border-[#334238] text-center space-y-2">
                  <div className="text-sm font-black text-white">
                    {customersSubTab === 'new_unactivated'
                      ? 'لا يوجد عملاء جدد بدون اشتراك مفعل حالياً'
                      : 'لا يوجد عملاء في الأرشيف حالياً'}
                  </div>
                  <p className="text-xs text-[#A6B5AA]">
                    {customersSubTab === 'new_unactivated'
                      ? 'جميع العملاء المسجلين تم تفعيل اشتراكاتهم وانتقلت بطاقاتهم إلى تبويب عملاء واشتراكات الجيم.'
                      : 'يمكنك أرشفة أي عميل من قائمة العملاء الجدد أو من صفحة تفاصيل العميل.'}
                  </p>
                </div>
              ) : currentViewMode === 'table' ? (
                <div className="lifegym-table-scroll rounded-2xl border border-[#334238]">
                  <table className="min-w-[900px] w-full text-right text-xs whitespace-nowrap">
                    <thead className="bg-[#18261C] text-[#A6B5AA] border-b border-[#334238]">
                      <tr>
                        <th className="py-3 px-4">رقم العضوية الموحد</th>
                        <th className="py-3 px-4">الاسم الكامل</th>
                        <th className="py-3 px-4">رقم الجوال (E.164)</th>
                        <th className="py-3 px-4">رقم الهوية / الإقامة</th>
                        <th className="py-3 px-4">حالة الاشتراك</th>
                        <th className="py-3 px-4">الأطفال</th>
                        <th className="py-3 px-4">الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#334238] bg-[#202A23]">
                      {displayedCustomers.map((cust) => {
                        const kidsCount = state.customerDependents.filter(
                          (d) => d.guardianUid === cust.uid
                        ).length;
                        const pendingReqs = state.subscriptionRequests.filter(
                          (r) =>
                            (r.requesterUid === cust.uid || r.beneficiaryId === cust.uid) &&
                            r.requestStatus === 'pending_review'
                        );
                        const unifiedMemNumber = cust.membershipNumber || 'LG-1000';

                        return (
                          <tr key={cust.uid} className="hover:bg-[#1B251E]">
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => openCustomerDossier(cust.uid)}
                                className="px-2.5 py-1 rounded-xl bg-[#18261C] border border-[#39A751]/60 text-[#39A751] hover:bg-[#39A751] hover:text-[#0A0D0B] font-black tabular-nums text-xs transition-colors whitespace-nowrap"
                              >
                                {unifiedMemNumber}
                              </button>
                            </td>
                            <td className="py-3 px-4 font-bold text-white">{cust.fullName}</td>
                            <td dir="ltr" className="py-3 px-4 tabular-nums text-right text-white font-bold">
                              {cust.phone}
                            </td>
                            <td className="py-3 px-4 tabular-nums text-white">{cust.nationalId}</td>
                            <td className="py-3 px-4">
                              {pendingReqs.length > 0 ? (
                                <span className="px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 text-amber-300 font-bold text-[11px]">
                                  بانتظار تأكيد الدفع ({pendingReqs[0].planName})
                                </span>
                              ) : (
                                <span className="text-xs font-bold text-[#A6B5AA]">
                                  حساب جديد (لم يُفعّل اشتراك بعد)
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 tabular-nums font-bold text-white">
                              {kidsCount} أطفال
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openCustomerDossier(cust.uid)}
                                  className="px-3 py-1.5 rounded-xl bg-[#18261C] hover:bg-[#39A751] hover:text-[#0A0D0B] text-white font-bold flex items-center gap-1"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>عرض التفاصيل وإضافة اشتراك</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setArchivingCustomerTarget({
                                      customer: cust,
                                      nextArchivedState: !cust.isArchived,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-xl bg-[#0A0D0B] hover:bg-amber-500/20 border border-[#334238] hover:border-amber-500/50 text-[#A6B5AA] hover:text-amber-300 font-bold flex items-center gap-1"
                                >
                                  {cust.isArchived ? (
                                    <>
                                      <ArchiveRestore className="w-3.5 h-3.5" />
                                      <span>إلغاء الأرشفة</span>
                                    </>
                                  ) : (
                                    <>
                                      <Archive className="w-3.5 h-3.5" />
                                      <span>أرشفة العميل</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="lifegym-cards-grid">
                  {displayedCustomers.map((cust) => {
                    const kidsCount = state.customerDependents.filter(
                      (d) => d.guardianUid === cust.uid
                    ).length;
                    const pendingReqs = state.subscriptionRequests.filter(
                      (r) =>
                        (r.requesterUid === cust.uid || r.beneficiaryId === cust.uid) &&
                        r.requestStatus === 'pending_review'
                    );
                    const unifiedMemNumber = cust.membershipNumber || 'LG-1000';

                    return (
                      <div
                        key={cust.uid}
                        className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] hover:border-[#39A751]/70 flex flex-col justify-between gap-3 transition-all"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <button
                              type="button"
                              onClick={() => openCustomerDossier(cust.uid)}
                              className="text-[11px] font-black text-[#39A751] hover:underline tabular-nums whitespace-nowrap"
                            >
                              {unifiedMemNumber}
                            </button>
                            <span className="text-[10px] font-bold text-[#A6B5AA] tabular-nums whitespace-nowrap">
                              {kidsCount > 0 ? `${kidsCount} أطفال` : 'حساب جديد'}
                            </span>
                          </div>

                          <h3 className="text-sm font-black text-white leading-snug">
                            {cust.fullName}
                          </h3>

                          <div className="space-y-2 pt-2 border-t border-[#334238]">
                            <div className="p-2.5 rounded-xl bg-[#18261C] border border-[#334238]/80 space-y-0.5">
                              <div className="text-[10px] font-bold text-[#A6B5AA]">رقم الجوال</div>
                              <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums">
                                <Smartphone className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                                <span dir="ltr">{cust.phone}</span>
                              </div>
                            </div>

                            <div className="p-2.5 rounded-xl bg-[#18261C] border border-[#334238]/80 space-y-0.5">
                              <div className="text-[10px] font-bold text-[#A6B5AA]">رقم الإقامة</div>
                              <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums">
                                <IdCard className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                                <span dir="ltr">{cust.nationalId}</span>
                              </div>
                            </div>

                            <div className="flex justify-between items-center text-[11px] text-[#A6B5AA] pt-0.5">
                              <span>حالة الاشتراك:</span>
                              {pendingReqs.length > 0 ? (
                                <span className="text-amber-300 font-extrabold">
                                  بانتظار تأكيد الدفع ({pendingReqs.length})
                                </span>
                              ) : (
                                <span className="text-[#39A751] font-bold">
                                  بانتظار اختيار باقة
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#334238] space-y-2">
                          <button
                            type="button"
                            onClick={() => openCustomerDossier(cust.uid)}
                            className="w-full py-2 px-2.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>عرض التفاصيل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setArchivingCustomerTarget({
                                customer: cust,
                                nextArchivedState: !cust.isArchived,
                              })
                            }
                            className="w-full py-1.5 px-2.5 rounded-xl bg-[#18261C] hover:bg-amber-500/20 border border-[#334238] hover:border-amber-500/50 text-[#A6B5AA] hover:text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            {cust.isArchived ? (
                              <>
                                <ArchiveRestore className="w-3.5 h-3.5" />
                                <span>إلغاء الأرشفة</span>
                              </>
                            ) : (
                              <>
                                <Archive className="w-3.5 h-3.5" />
                                <span>أرشفة العميل</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* =========================================================
            TAB 3: GYM MEMBERSHIPS (تبويب عملاء واشتراكات الجيم — 4 لابتوب/تابليت أفقي، 2 تابليت عمودي، 3 جوال أفقي، 1 جوال عمودي)
           ========================================================= */}
        {mainTab === 'gym_memberships' && (
          <div className="p-4 sm:p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-5 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-white">
                  عملاء واشتراكات الجيم
                </h2>
              </div>
              {renderViewModeToolbar('عملاء الجيم')}
            </div>

            {currentViewMode === 'table' ? (
              <div className="lifegym-table-scroll rounded-2xl border border-[#334238]">
                <table className="min-w-[920px] w-full text-right text-xs whitespace-nowrap">
                  <thead className="bg-[#18261C] text-[#A6B5AA] border-b border-[#334238]">
                    <tr>
                      <th className="py-3 px-4">رقم العضوية الموحد</th>
                      <th className="py-3 px-4">العميل</th>
                      <th className="py-3 px-4">الباقة والسعر المدفوع</th>
                      <th className="py-3 px-4">البداية والنهاية</th>
                      <th className="py-3 px-4">الأيام المتبقية</th>
                      <th className="py-3 px-4">الحالة</th>
                      <th className="py-3 px-4">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#334238] bg-[#202A23]">
                    {state.gymMemberships.map((mem) => {
                      const metrics = calculateMembershipDayMetrics(
                        mem.startDate,
                        mem.endDate,
                        todayISO
                      );
                      const paidPrice = mem.pricePaidSar ?? mem.planSnapshot.priceSar;
                      return (
                        <tr key={mem.id} className="hover:bg-[#1B251E]">
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => openCustomerDossier(mem.customerUid, mem.id)}
                              className="px-2.5 py-1 rounded-xl bg-[#18261C] border border-[#39A751]/60 font-black tabular-nums text-[#39A751] hover:bg-[#39A751] hover:text-[#0A0D0B] transition-colors whitespace-nowrap"
                              title="اضغط لفتح صفحة العميل وملف الاشتراكات"
                            >
                              {mem.membershipNumber}
                            </button>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => openCustomerDossier(mem.customerUid, mem.id)}
                              className="font-bold text-white hover:text-[#39A751] text-right whitespace-nowrap"
                            >
                              {mem.beneficiaryName}
                            </button>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-white mb-1">{mem.planName}</div>
                            <SubscriptionPriceBadge
                              currentPrice={paidPrice}
                              previousPrice={mem.planSnapshot.previousPriceSar}
                            />
                          </td>
                          <td className="py-3 px-4 tabular-nums text-[#A6B5AA]">
                            <div>من: {mem.startDate}</div>
                            <div className="text-white font-bold">إلى: {mem.endDate}</div>
                          </td>
                          <td className="py-3 px-4 tabular-nums font-extrabold text-[#39A751]">
                            {metrics.remainingDays} يوم ({metrics.completionPercentage}%)
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-[#39A751]">
                              {mem.status === 'active'
                                ? 'ساري'
                                : mem.status === 'expired'
                                ? 'منتهي'
                                : mem.status === 'paused'
                                ? 'موقوف مؤقتًا'
                                : mem.status === 'frozen'
                                ? 'مجمد'
                                : mem.status}
                            </div>
                            {mem.lastActionBadge && (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#18261C] border border-[#39A751]/50 text-[10px] font-black text-[#39A751]">
                                {mem.lastActionBadge}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {renderFourOrderedMembershipButtons('gym', mem, true)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              /* CARDS VIEW FOR GYM CUSTOMERS (4 Laptop/Tablet Landscape, 2 Tablet Portrait, 3 Mobile Landscape, 1 Mobile Portrait) */
              <div className="lifegym-gym-memberships-grid">
                {state.gymMemberships.map((mem) => {
                  const metrics = calculateMembershipDayMetrics(
                    mem.startDate,
                    mem.endDate,
                    todayISO
                  );
                  const paidPrice = mem.pricePaidSar ?? mem.planSnapshot.priceSar;
                  const custProfile = state.customerProfiles.find(
                    (c) => c.uid === mem.customerUid
                  );
                  return (
                    <div
                      key={mem.id}
                      className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] hover:border-[#39A751]/70 flex flex-col justify-between gap-2.5 transition-all"
                    >
                      <div className="flex flex-col gap-2">
                        {/* Row 1: Membership Number & Status Pill (Locked Height) */}
                        <div className="h-6 flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => openCustomerDossier(mem.customerUid, mem.id)}
                            className="text-[11px] font-black text-[#39A751] hover:underline tabular-nums whitespace-nowrap"
                          >
                            {mem.membershipNumber}
                          </button>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-lg whitespace-nowrap ${
                              mem.status === 'expired'
                                ? 'bg-amber-950/60 text-amber-400 border border-amber-500/40'
                                : 'bg-[#18261C] text-[#39A751]'
                            }`}
                          >
                            {mem.status === 'active'
                              ? 'ساري'
                              : mem.status === 'expired'
                              ? 'منتهي'
                              : mem.status === 'paused'
                              ? 'موقوف'
                              : 'مجمد'}
                          </span>
                        </div>

                        {/* Row 2: Beneficiary Name (Locked Single-Line Height) */}
                        <div className="h-6 flex items-center">
                          <button
                            type="button"
                            onClick={() => openCustomerDossier(mem.customerUid, mem.id)}
                            className="text-sm font-black text-white hover:text-[#39A751] text-right truncate w-full"
                          >
                            {mem.beneficiaryName}
                          </button>
                        </div>

                        {/* Row 3: Plan Name & Price Before/After Discount (Locked Single-Line Height) */}
                        <div className="h-6 flex items-center justify-between gap-1.5 text-xs">
                          <span className="font-bold text-[#39A751] truncate">{mem.planName}</span>
                          <SubscriptionPriceBadge
                            currentPrice={paidPrice}
                            previousPrice={mem.planSnapshot.previousPriceSar}
                          />
                        </div>

                        {/* Row 4: Reserved Slot for Extra Badge (e.g. "تم التجديد") — Stays Empty & Preserves Height When Absent */}
                        <div className="h-6 flex items-center">
                          {mem.lastActionBadge ? (
                            <span className="text-[10px] font-black text-[#39A751] bg-[#18261C] border border-[#39A751]/40 px-2 py-0.5 rounded-lg truncate">
                              {mem.lastActionBadge}
                            </span>
                          ) : (
                            <span aria-hidden="true" className="invisible text-[10px] px-2 py-0.5">
                              &nbsp;
                            </span>
                          )}
                        </div>

                        {/* Divider 1 (Aligned at the exact same level across all cards) + Phone & Iqama Boxes */}
                        <div className="space-y-1.5 pt-2.5 border-t border-[#334238]">
                          <div className="h-[52px] p-2 rounded-xl bg-[#18261C] border border-[#334238]/80 flex flex-col justify-center">
                            <div className="text-[10px] font-bold text-[#A6B5AA] leading-tight">
                              رقم الجوال
                            </div>
                            <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums mt-0.5">
                              <Smartphone className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                              <span dir="ltr" className="truncate">
                                {custProfile?.phone || '—'}
                              </span>
                            </div>
                          </div>

                          <div className="h-[52px] p-2 rounded-xl bg-[#18261C] border border-[#334238]/80 flex flex-col justify-center">
                            <div className="text-[10px] font-bold text-[#A6B5AA] leading-tight">
                              رقم الإقامة
                            </div>
                            <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums mt-0.5">
                              <IdCard className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                              <span dir="ltr" className="truncate">
                                {custProfile?.nationalId || '—'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Divider 2 + Period & Remaining Days + Timeline Progress Bar (Aligned at the exact same level across all cards) */}
                        <div className="space-y-1.5 text-[11px] text-[#A6B5AA] pt-2.5 border-t border-[#334238] tabular-nums">
                          <div className="h-5 flex items-center justify-between">
                            <span>الفترة:</span>
                            <span className="text-white font-bold">
                              {mem.startDate} ← {mem.endDate}
                            </span>
                          </div>
                          <div className="h-5 flex items-center justify-between">
                            <span>المتبقي:</span>
                            <span className="text-[#39A751] font-black">
                              {metrics.remainingDays} يوم من {metrics.totalDays}
                            </span>
                          </div>

                          {/* Mini Unified Progress Bar */}
                          <div className="w-full h-2 rounded-full bg-[#0A0D0B] border border-[#334238] overflow-hidden">
                            <div
                              className="h-full bg-[#39A751]"
                              style={{ width: `${metrics.completionPercentage}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[#334238] space-y-2">
                        {renderFourOrderedMembershipButtons('gym', mem, false, false, true)}
                        <button
                          type="button"
                          onClick={() => openCustomerDossier(mem.customerUid, mem.id)}
                          className="w-full py-1.5 rounded-xl bg-[#18261C] hover:bg-[#334238] text-white text-[11px] font-bold flex items-center justify-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#39A751]" />
                          <span>عرض التفاصيل وملف الاشتراكات</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =========================================================
            TAB 4: MARTIAL ARTS HUB (تسجيل الحضور وسجل الحضور للمدير)
           ========================================================= */}
        {mainTab === 'martial_arts' && (
          <div className="space-y-5">
            {/* Sub-Tabs Bar: Only "تسجيل الحضور" and (if Manager/Admin) "سجل الحضور" */}
            <div className="flex flex-wrap gap-2 p-2 rounded-2xl bg-[#1B251E] border border-[#334238]">
              <button
                type="button"
                onClick={() => setMaSubTab('attendance_checkin')}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
                  maSubTab === 'attendance_checkin'
                    ? 'bg-[#39A751] text-[#0A0D0B]'
                    : 'text-[#A6B5AA] hover:bg-[#202A23] hover:text-white'
                }`}
              >
                تسجيل الحضور
              </button>

              {canViewSessionLogsAndReverse && (
                <button
                  type="button"
                  onClick={() => setMaSubTab('session_logs')}
                  className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
                    maSubTab === 'session_logs'
                      ? 'bg-[#39A751] text-[#0A0D0B]'
                      : 'text-[#A6B5AA] hover:bg-[#202A23] hover:text-white'
                  }`}
                >
                  سجل الحضور
                </button>
              )}
            </div>

            {/* SUB-TAB: SESSION ATTENDANCE CHECK-IN ("تسجيل الحضور") */}
            {maSubTab === 'attendance_checkin' && (
              <div className="p-6 sm:p-8 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-6">
                <div className="border-b border-[#334238] pb-4">
                  <div className="text-xs font-bold text-[#39A751]">
                    تأكيد الحصة لفرد واحد فقط في كل عملية بحث — تفادياً للخطأ
                  </div>
                  <h2 className="text-2xl font-black text-white mt-0.5">
                    تسجيل حضور الحصة التدريبية
                  </h2>
                  <p className="text-xs text-[#A6B5AA] mt-1">
                    ابحث برقم جوال العميل أولاً، ثم اختر العميل ليظهر هو وكل المرتبطين برقم الجوال، ثم اختر الفرد الحاضر لتأكيد حصته.
                  </p>
                </div>

                {checkinMessage && (
                  <div
                    className={`p-4 rounded-2xl border text-xs sm:text-sm font-extrabold flex items-center justify-between gap-3 ${
                      checkinMessage.type === 'success'
                        ? 'bg-[#18261C] border-[#39A751] text-[#39A751]'
                        : 'bg-red-950/50 border-red-500/40 text-red-300'
                    }`}
                  >
                    <span>{checkinMessage.text}</span>
                    <button
                      type="button"
                      onClick={() => setCheckinMessage(null)}
                      className="text-xs underline shrink-0"
                    >
                      إغلاق
                    </button>
                  </div>
                )}

                <div
                  className={`grid grid-cols-1 ${
                    selectedBeneficiaryId ? 'lg:grid-cols-12' : 'max-w-2xl mx-auto'
                  } gap-6 items-start`}
                >
                  {/* Step 1: Search Box Card */}
                  <div
                    className={`${
                      selectedBeneficiaryId ? 'lg:col-span-5' : 'w-full'
                    } space-y-4 p-5 sm:p-6 rounded-2xl bg-[#202A23] border border-[#334238]`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-extrabold text-white">
                        البحث برقم الجوال أو اسم العميل
                      </div>
                      {(searchPhoneQuery || selectedCustomerForCheckinUid || selectedBeneficiaryId) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchPhoneQuery('');
                            setSelectedCustomerForCheckinUid('');
                            setSelectedBeneficiaryId('');
                            setCheckinMessage(null);
                          }}
                          className="text-xs text-[#39A751] hover:underline font-bold"
                        >
                          بحث جديد
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <input
                        dir="ltr"
                        type="text"
                        aria-label="رقم جوال المشترك أو ولي الأمر للبحث"
                        value={searchPhoneQuery}
                        onChange={(e) => {
                          setSearchPhoneQuery(e.target.value);
                          setSelectedCustomerForCheckinUid('');
                          setSelectedBeneficiaryId('');
                          setCheckinMessage(null);
                        }}
                        placeholder="ابحث برقم الجوال مثل: 554155728"
                        className="w-full px-4 py-3.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm font-bold tabular-nums text-left"
                      />
                      <Search className="w-4 h-4 text-[#39A751] absolute right-3.5 top-4 pointer-events-none" />
                    </div>

                    {/* Step 2: Matching Customer Selection (Only appears when searching and before customer is chosen) */}
                    {searchPhoneQuery.trim() !== '' && !selectedCustomerForCheckinUid && (
                      <div className="space-y-2 pt-3 border-t border-[#334238]">
                        {matchingCustomersForAttendance.length > 0 ? (
                          <>
                            <div className="text-xs text-[#A6B5AA] font-bold">
                              اختر العميل لعرض جميع المرتبطين برقم الجوال:
                            </div>
                            <div className="space-y-2">
                              {matchingCustomersForAttendance.map((cust) => (
                                <button
                                  key={cust.uid}
                                  type="button"
                                  onClick={() => {
                                    setSelectedCustomerForCheckinUid(cust.uid);
                                    setSelectedBeneficiaryId('');
                                    setCheckinMessage(null);
                                  }}
                                  className="w-full p-3.5 rounded-xl bg-[#0A0D0B] hover:bg-[#18261C] border border-[#334238] hover:border-[#39A751] text-right flex items-center justify-between transition-colors"
                                >
                                  <div>
                                    <div className="text-sm font-black text-white">
                                      {cust.fullName}
                                    </div>
                                    <div className="text-xs text-[#A6B5AA] tabular-nums mt-0.5" dir="ltr">
                                      {cust.phone}
                                    </div>
                                  </div>
                                  <span className="px-3 py-1 rounded-lg bg-[#39A751] text-[#0A0D0B] text-xs font-extrabold">
                                    اختيار العميل
                                  </span>
                                </button>
                              ))}
                            </div>
                          </>
                        ) : (
                          <div className="p-4 rounded-xl bg-[#0A0D0B] border border-[#334238] text-xs text-[#A6B5AA] text-center">
                            لا يوجد عميل مطابق لرقم الجوال المدخل.
                          </div>
                        )}
                      </div>
                    )}

                    {/* Step 3: Display Selected Customer & All Linked Persons on that Phone Number */}
                    {matchedCustomerAccount && (
                      <div className="space-y-3 pt-3 border-t border-[#334238]">
                        <div className="p-3 rounded-xl bg-[#18261C] border border-[#39A751]/50 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#39A751]">
                              العميل المختار والمرتبطون برقم الجوال
                            </div>
                            <div className="text-sm font-black text-white mt-0.5">
                              {matchedCustomerAccount.fullName}
                            </div>
                            <div className="text-xs text-[#A6B5AA] tabular-nums" dir="ltr">
                              {matchedCustomerAccount.phone}
                            </div>
                          </div>
                        </div>

                        <div className="text-xs font-bold text-white">
                          اختر الفرد الحاضر لتأكيد حضور الحصة (فرد واحد فقط):
                        </div>
                        <div className="space-y-2">
                          {linkedPersonsForAttendance.map((person) => {
                            const hasSpMem = state.sportsMemberships.find(
                              (m) => m.beneficiaryId === person.id
                            );
                            const isSelected = selectedBeneficiaryId === person.id;
                            return (
                              <button
                                key={person.id}
                                type="button"
                                onClick={() => {
                                  setSelectedBeneficiaryId(person.id);
                                  setCheckinMessage(null);
                                }}
                                className={`w-full p-3.5 rounded-xl border text-right flex items-center justify-between transition-colors ${
                                  isSelected
                                    ? 'bg-[#18261C] border-[#39A751] text-white'
                                    : 'bg-[#0A0D0B] border-[#334238] text-[#A6B5AA] hover:text-white hover:border-[#39A751]/60'
                                }`}
                              >
                                <div>
                                  <div className="text-sm font-extrabold text-white">
                                    {person.name}
                                  </div>
                                  <div className="text-[11px] text-[#A6B5AA]">
                                    {person.roleLabel} · العمر: {person.age} سنة
                                  </div>
                                </div>
                                <div className="text-left">
                                  {hasSpMem ? (
                                    <span className="text-xs font-black text-[#39A751] tabular-nums">
                                      متبقي {hasSpMem.sessionsRemaining} حصص
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-[#A6B5AA]">
                                      لا يوجد اشتراك قتالي
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Step 4: Attendance Registration Box — ONLY appears after selecting a specific beneficiary */}
                  {selectedBeneficiaryId && (
                    <div className="lg:col-span-7 p-6 rounded-2xl bg-[#202A23] border border-[#334238] space-y-5">
                      {selectedBeneficiaryMembership ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#334238]">
                            <div>
                              <button
                                type="button"
                                onClick={() =>
                                  openCustomerDossier(
                                    selectedBeneficiaryMembership.accountOwnerUid,
                                    selectedBeneficiaryMembership.id
                                  )
                                }
                                className="text-xs text-[#39A751] font-black tabular-nums hover:underline"
                              >
                                رقم العضوية الرياضية: {selectedBeneficiaryMembership.membershipNumber} (اضغط لملف العميل)
                              </button>
                              <h3 className="text-xl font-black text-white mt-0.5">
                                المستفيد الحاضر: {selectedBeneficiaryMembership.beneficiaryName}
                              </h3>
                              <div className="text-xs text-[#A6B5AA] mt-0.5">
                                الرياضة:{' '}
                                <strong className="text-white">
                                  {selectedBeneficiaryMembership.selectedSportName}
                                </strong>{' '}
                                · الباقة:{' '}
                                <strong className="text-white">
                                  {selectedBeneficiaryMembership.planName}
                                </strong>
                              </div>
                            </div>
                            <div className="text-xs font-extrabold text-[#39A751]">
                              صالح حتى: {selectedBeneficiaryMembership.endDate}
                            </div>
                          </div>

                          {/* Live Session Balance Indicators */}
                          <div className="grid grid-cols-3 gap-3">
                            <div className="p-4 rounded-2xl bg-[#18261C] border border-[#334238] text-center">
                              <div className="text-xs text-[#A6B5AA]">إجمالي الحصص</div>
                              <div className="text-2xl font-black text-white tabular-nums mt-1">
                                {selectedBeneficiaryMembership.totalSessionsAllocated}
                              </div>
                            </div>
                            <div className="p-4 rounded-2xl bg-[#18261C] border border-[#334238] text-center">
                              <div className="text-xs text-[#A6B5AA]">الحصص المستخدمة</div>
                              <div className="text-2xl font-black text-white tabular-nums mt-1">
                                {selectedBeneficiaryMembership.sessionsUsed}
                              </div>
                            </div>
                            <div className="p-4 rounded-2xl bg-[#18261C] border-2 border-[#39A751] text-center">
                              <div className="text-xs text-[#39A751] font-bold">الرصيد المتبقي</div>
                              <div
                                data-testid="selected-member-remaining-sessions"
                                className="text-3xl font-black text-[#39A751] tabular-nums mt-1"
                              >
                                {selectedBeneficiaryMembership.sessionsRemaining}
                              </div>
                            </div>
                          </div>

                          {/* Staff Identity Verification Checkbox */}
                          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#0A0D0B] border border-[#334238] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={identityConfirmed}
                              onChange={(e) => setIdentityConfirmed(e.target.checked)}
                              className="w-4 h-4 accent-[#39A751]"
                            />
                            <span className="text-xs font-bold text-white">
                              تم التحقق من هوية المستفيد الحاضر ({selectedBeneficiaryMembership.beneficiaryName}) ومطابقته لبيانات العضوية وفق إجراءات النادي
                            </span>
                          </label>

                          <button
                            type="button"
                            onClick={async () => {
                              setCheckinMessage(null);
                              const attendedName = selectedBeneficiaryMembership.beneficiaryName;
                              const nowTimeStr = `${String(new Date().getHours()).padStart(
                                2,
                                '0'
                              )}:${String(new Date().getMinutes()).padStart(2, '0')}:${String(
                                new Date().getSeconds()
                              ).padStart(2, '0')}`;
                              const res = await handleRecordAttendance({
                                membershipId: selectedBeneficiaryMembership.id,
                                expectedBeneficiaryId: selectedBeneficiaryId,
                                identityVerifiedByStaff: identityConfirmed,
                                attendanceDateISO: todayISO,
                                attendanceTimeHHMM: nowTimeStr,
                              });
                              if (res.ok) {
                                // Reset search and selection so staff must search again for the next person
                                setSearchPhoneQuery('');
                                setSelectedCustomerForCheckinUid('');
                                setSelectedBeneficiaryId('');
                                setCheckinMessage({
                                  type: 'success',
                                  text: `تم تأكيد حضور الحصة للمستفيد (${attendedName}) وخصم حصة واحدة بنجاح! لتسجيل حضور شخص آخر (حتى لو على نفس رقم الجوال) يرجى البحث مرة أخرى تفادياً للخطأ.`,
                                });
                              } else {
                                setCheckinMessage({
                                  type: 'error',
                                  text: res.error || 'تعذر تسجيل الحضور',
                                });
                              }
                            }}
                            className="w-full py-4 rounded-2xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-base flex items-center justify-center gap-2 transition-colors"
                          >
                            <CheckCircle2 className="w-5 h-5" />
                            <span>تأكيد حضور الحصة (خصم 1 حصة)</span>
                          </button>
                        </>
                      ) : (
                        <div className="p-8 text-center space-y-2">
                          <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
                          <div className="text-base font-bold text-white">
                            المستفيد المختار لا يمتلك اشتراك ألعاب قتالية نشط
                          </div>
                          <p className="text-xs text-[#A6B5AA]">
                            يمنع النظام خصم حصة من عضوية طفل آخر أو من عضوية الجيم الخاصة بولي الأمر. يرجى اختيار المستفيد المشترك في الألعاب القتالية.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB: SESSION LOGS & REVERSAL (سجل الحضور — يظهر لصلاحيات المدير فقط) */}
            {maSubTab === 'session_logs' && canViewSessionLogsAndReverse && (
              <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-black text-white">
                      سجل الحضور وصلاحية عكس الحضور (صلاحية المدير)
                    </h3>
                    <p className="text-xs text-[#A6B5AA]">
                      كل عملية حضور مرتبطة بالموظف والتاريخ والوقت، ويمكن للمدير فقط عكس الحضور المسجل بالخطأ مع إلزامية ذكر السبب.
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[#334238]">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#18261C] text-[#A6B5AA] border-b border-[#334238]">
                      <tr>
                        <th className="py-3 px-4">رقم العضوية</th>
                        <th className="py-3 px-4">التاريخ والوقت</th>
                        <th className="py-3 px-4">المستفيد</th>
                        <th className="py-3 px-4">الرياضة</th>
                        <th className="py-3 px-4">الموظف المسجل</th>
                        <th className="py-3 px-4">الرصيد بعد الحصة</th>
                        <th className="py-3 px-4">الحالة</th>
                        <th className="py-3 px-4">إجراء المدير</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#334238] bg-[#202A23]">
                      {state.sportsAttendance.map((att) => (
                        <tr key={att.id}>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() =>
                                openCustomerDossier(att.accountOwnerUid, att.membershipId)
                              }
                              className="text-[#39A751] font-black tabular-nums hover:underline"
                            >
                              {att.membershipNumber}
                            </button>
                          </td>
                          <td className="py-3 px-4 tabular-nums font-bold text-white">
                            {att.attendanceDate} · {att.attendanceTime}
                          </td>
                          <td className="py-3 px-4 font-bold text-white">{att.beneficiaryName}</td>
                          <td className="py-3 px-4 text-white">{att.sportName}</td>
                          <td className="py-3 px-4 text-[#A6B5AA]">{att.recordedByStaffName}</td>
                          <td className="py-3 px-4 tabular-nums font-extrabold text-[#39A751]">
                            {att.remainingBalanceAfter} حصص
                          </td>
                          <td className="py-3 px-4">
                            {att.status === 'present' ? (
                              <span className="text-[#39A751] font-bold">حضور معتمد</span>
                            ) : (
                              <span className="text-amber-400 font-bold">
                                معكوس ({att.reversalReason})
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {att.status === 'present' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReversingAttendanceId(att.id);
                                  setReversalReason('');
                                }}
                                className="px-3 py-1.5 rounded-xl bg-[#18261C] hover:bg-amber-500 hover:text-[#0A0D0B] text-amber-400 font-bold flex items-center gap-1"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>عكس الحضور</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================
            TAB 5: SUBSCRIPTION REQUESTS (طلبات الاشتراك ومراجعة المدفوعات)
           ========================================================= */}
        {mainTab === 'requests' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-white">
                  طلبات الاشتراك
                </h2>
              </div>
              {renderViewModeToolbar('طلبات الاشتراك')}
            </div>

            {currentViewMode === 'table' ? (
              <div className="overflow-x-auto rounded-2xl border border-[#334238]">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#18261C] text-[#A6B5AA] border-b border-[#334238]">
                    <tr>
                      <th className="py-3 px-4">رقم الطلب</th>
                      <th className="py-3 px-4">مقدم الطلب</th>
                      <th className="py-3 px-4">المستفيد</th>
                      <th className="py-3 px-4">الباقة والرياضة</th>
                      <th className="py-3 px-4">المبلغ وطريقة الدفع</th>
                      <th className="py-3 px-4">حالة التحقق من الدفع</th>
                      <th className="py-3 px-4">حالة الطلب</th>
                      <th className="py-3 px-4">إجراءات المراجعة والتفاصيل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#334238] bg-[#202A23]">
                    {state.subscriptionRequests.map((req) => {
                      const matchedPlan =
                        state.gymPlans.find((p) => p.id === req.planId) ||
                        state.sportsPlans.find((p) => p.id === req.planId);
                      return (
                      <tr key={req.id} className="hover:bg-[#1B251E]">
                        <td className="py-3 px-4 font-bold tabular-nums text-[#39A751]">
                          <button
                            type="button"
                            onClick={() =>
                              openCustomerDossier(req.requesterUid, req.resultingMembershipId)
                            }
                            className="hover:underline"
                          >
                            {req.requestNumber}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-white">
                          <button
                            type="button"
                            onClick={() =>
                              openCustomerDossier(req.requesterUid, req.resultingMembershipId)
                            }
                            className="font-bold hover:text-[#39A751]"
                          >
                            {req.requesterName}
                          </button>
                        </td>
                        <td className="py-3 px-4 font-bold text-white">{req.beneficiaryName}</td>
                        <td className="py-3 px-4 text-white">
                          {req.planName}
                          {req.selectedSportName ? ` — ${req.selectedSportName}` : ''}
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          <div className="flex flex-col items-start gap-1">
                            <SubscriptionPriceBadge
                              currentPrice={req.amountSar}
                              previousPrice={matchedPlan?.previousPriceSar}
                            />
                            <span className="text-[10px] text-[#A6B5AA]">
                              {req.paymentReference || req.paymentMethod}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {req.paymentStatus === 'verified' ? (
                            <span className="text-[#39A751] font-bold">دفع مؤكد</span>
                          ) : req.paymentStatus === 'rejected' ? (
                            <span className="text-red-400 font-bold">مرفوض</span>
                          ) : (
                            <span className="text-amber-400 font-bold">بانتظار مطابقة الدفع</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-bold text-white">
                          {req.requestStatus === 'approved'
                            ? 'معتمد ومفعل'
                            : req.requestStatus === 'rejected'
                            ? `مرفوض (${req.rejectionReason})`
                            : 'قيد المراجعة'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {req.requestStatus === 'pending_review' && (
                              <>
                                {req.paymentStatus !== 'verified' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleReviewRequest({
                                        requestId: req.id,
                                        decision: 'verify_payment_only',
                                      })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-[#18261C] hover:bg-[#334238] text-[#39A751] font-bold"
                                  >
                                    تأكيد التحصيل
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleReviewRequest({
                                      requestId: req.id,
                                      decision: 'approve_and_activate',
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold"
                                >
                                  موافقة وتفعيل
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingRequestId(req.id);
                                    setRejectionReasonText('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300 font-bold"
                                >
                                  رفض
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedRequestIdForDetails(req.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#18261C] hover:bg-[#39A751] text-white hover:text-[#0A0D0B] font-bold flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>عرض التفاصيل</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              /* CARDS VIEW FOR SUBSCRIPTION REQUESTS (4 Cards per Row — Comfortable Spacing & Proportions) */
              <div className="lifegym-requests-grid">
                {state.subscriptionRequests.map((req) => {
                  const conciseSport = req.selectedSportName
                    ? req.selectedSportName.split('—')[0].trim()
                    : null;
                  const matchedPlan =
                    state.gymPlans.find((p) => p.id === req.planId) ||
                    state.sportsPlans.find((p) => p.id === req.planId);

                  return (
                    <div
                      key={req.id}
                      className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] hover:border-[#39A751]/70 flex flex-col justify-between gap-3.5 transition-all"
                    >
                      <div className="space-y-3">
                        {/* Top Row: Request Number & Status Pill on one balanced horizontal row */}
                        <div className="flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedRequestIdForDetails(req.id)}
                            className="px-2 py-1 rounded-lg bg-[#0A0D0B] border border-[#334238] text-[10px] font-black text-[#39A751] hover:border-[#39A751] tabular-nums whitespace-nowrap transition-colors"
                          >
                            {req.requestNumber}
                          </button>
                          <span
                            className={`px-2 py-1 rounded-lg text-[10px] font-extrabold whitespace-nowrap border ${
                              req.paymentStatus === 'verified'
                                ? 'bg-[#18261C] border-[#39A751]/40 text-[#39A751]'
                                : req.paymentStatus === 'rejected'
                                ? 'bg-red-950/50 border-red-500/40 text-red-300'
                                : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
                            }`}
                          >
                            {req.paymentStatus === 'verified'
                              ? 'دفع مؤكد'
                              : req.paymentStatus === 'rejected'
                              ? 'مرفوض'
                              : 'قيد المراجعة'}
                          </span>
                        </div>

                        {/* Beneficiary Name */}
                        <div>
                          <div className="text-[11px] font-bold text-[#A6B5AA] mb-1">
                            اسم المستفيد
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedRequestIdForDetails(req.id)}
                            className="text-sm sm:text-[15px] font-black text-white hover:text-[#39A751] text-right block w-full leading-snug transition-colors"
                          >
                            {req.beneficiaryName}
                          </button>
                        </div>

                        {/* Essential Package & Amount (Before & After Discount) Inset Box */}
                        <div className="p-3.5 rounded-xl bg-[#18261C]/80 border border-[#334238] space-y-2.5">
                          <div>
                            <div className="text-[11px] font-bold text-[#A6B5AA] mb-1">
                              الباقة
                            </div>
                            <div className="text-xs sm:text-[13px] font-extrabold text-[#39A751] leading-relaxed">
                              {conciseSport ? `ألعاب قتالية — ${conciseSport}` : req.planName}
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-[#334238]/80 flex items-center justify-between gap-2 tabular-nums">
                            <span className="text-xs font-bold text-[#A6B5AA]">سعر الاشتراك</span>
                            <SubscriptionPriceBadge
                              currentPrice={req.amountSar}
                              previousPrice={matchedPlan?.previousPriceSar}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Card Footer Actions — Proportioned so button labels never overflow */}
                      <div className="pt-3 border-t border-[#334238] space-y-2">
                        {req.requestStatus === 'pending_review' && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewRequest({
                                  requestId: req.id,
                                  decision: 'approve_and_activate',
                                })
                              }
                              className="flex-[1.6] py-2.5 px-3 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-black text-center whitespace-nowrap transition-colors"
                            >
                              موافقة وتفعيل
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingRequestId(req.id);
                                setRejectionReasonText('');
                              }}
                              className="flex-1 py-2.5 px-3 rounded-xl bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-500/30 text-xs font-bold text-center whitespace-nowrap transition-colors"
                            >
                              رفض
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedRequestIdForDetails(req.id)}
                          className="w-full py-2.5 px-3 rounded-xl bg-[#0A0D0B] hover:bg-[#18261C] border border-[#334238] hover:border-[#39A751]/60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#39A751]" />
                          <span>عرض التفاصيل</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =========================================================
            TAB 7: PLANS MANAGEMENT (إدارة الباقات — الجيم والألعاب القتالية — حفظ يدوي عبر زر الحفظ فقط)
           ========================================================= */}
        {mainTab === 'plans' && (
          <div className="space-y-6">
            {/* Top Save Toolbar for Plans */}
            <div className="p-4 sm:p-5 rounded-3xl bg-[#18261C] border border-[#39A751]/60 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-black text-white">
                  تعديل محتوى وأسعار الباقات (الجيم والألعاب القتالية)
                </h2>
                <p className="text-xs text-[#A6B5AA] mt-0.5">
                  قم بإجراء التعديلات المطلوبة على أي باقة، ثم اضغط على زر «حفظ تعديلات الباقات» لتنعكس التغييرات فوراً على الموقع.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleUpdateCmsAndPlans({
                    gymPlans: gymPlansDraft,
                    sportsPlans: sportsPlansDraft,
                  })
                }
                className="px-6 py-2.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-xs sm:text-sm flex items-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>حفظ تعديلات الباقات</span>
              </button>
            </div>

            {/* Gym Plans Editor */}
            <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-black text-white">
                  إدارة باقات الجيم (اسم الاشتراك، الأيام الإضافية، الإظهار والإخفاء، الأسعار، والتحكم في محتوى البطاقة)
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateCmsAndPlans({
                      gymPlans: gymPlansDraft,
                      sportsPlans: sportsPlansDraft,
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-xs"
                >
                  حفظ تعديلات الباقات
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
                {gymPlansDraft.map((plan, idx) => {
                  const isContentOpen = expandedCardContentPlanId === plan.id;
                  const offerMode: OfferDisplayMode = plan.offerDisplayMode ?? 'range';
                  const showAccess = plan.showAccessText ?? true;
                  const accessText =
                    plan.cardAccessText ?? 'دخول كامل لصالات الحديد والكارديو واللياقة';
                  const showPause = plan.showPauseInfo ?? true;

                  return (
                    <div
                      key={plan.id}
                      className={`p-5 rounded-2xl bg-[#202A23] border transition-all flex flex-col justify-between space-y-3 ${
                        plan.isPublished
                          ? 'border-[#334238]'
                          : 'border-amber-500/40 opacity-75'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#334238]">
                          <span
                            className={`text-[11px] font-extrabold ${
                              plan.isPublished ? 'text-[#39A751]' : 'text-amber-400'
                            }`}
                          >
                            {plan.isPublished ? 'ظاهر في الموقع' : 'مخفي من الموقع'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...gymPlansDraft];
                              updated[idx] = { ...plan, isPublished: !plan.isPublished };
                              setGymPlansDraft(updated);
                            }}
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold flex items-center gap-1 transition-colors ${
                              plan.isPublished
                                ? 'bg-[#18261C] hover:bg-amber-500/20 text-[#A6B5AA] hover:text-amber-300 border border-[#334238]'
                                : 'bg-[#39A751] text-[#0A0D0B]'
                            }`}
                          >
                            {plan.isPublished ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>إخفاء الباقة</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>إظهار الباقة</span>
                              </>
                            )}
                          </button>
                        </div>

                        {/* Distinctive Price Before & After Discount Preview Box */}
                        <SubscriptionPriceBadge
                          currentPrice={plan.priceSar}
                          previousPrice={plan.previousPriceSar}
                          variant="box"
                          className="w-full justify-between"
                        />

                        <div className="grid grid-cols-1 gap-3 text-xs">
                          <div>
                            <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                              اسم الاشتراك
                            </label>
                            <input
                              type="text"
                              aria-label={`اسم الاشتراك لباقة الجيم ${idx + 1}`}
                              value={plan.name}
                              onChange={(e) => {
                                const updated = [...gymPlansDraft];
                                updated[idx] = { ...plan, name: e.target.value };
                                setGymPlansDraft(updated);
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white font-black text-xs sm:text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                              السعر الحالي (ريال)
                            </label>
                            <LifeGymNumberStepper
                              ariaLabel={`السعر الحالي لباقة ${plan.name}`}
                              value={plan.priceSar}
                              min={0}
                              step={10}
                              onChange={(nextVal) => {
                                const updated = [...gymPlansDraft];
                                updated[idx] = { ...plan, priceSar: nextVal };
                                setGymPlansDraft(updated);
                              }}
                            />
                          </div>
                          <div>
                            <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                              السعر السابق (مشطوب)
                            </label>
                            <LifeGymNumberStepper
                              ariaLabel={`السعر السابق لباقة ${plan.name}`}
                              value={plan.previousPriceSar}
                              min={0}
                              step={10}
                              onChange={(nextVal) => {
                                const updated = [...gymPlansDraft];
                                updated[idx] = { ...plan, previousPriceSar: nextVal };
                                setGymPlansDraft(updated);
                              }}
                            />
                          </div>
                          <div>
                            <label className="text-[#39A751] block mb-1.5 font-extrabold">
                              الأيام الإضافية (يوم مجاني للباقة)
                            </label>
                            <LifeGymNumberStepper
                              ariaLabel={`الأيام الإضافية لباقة ${plan.name}`}
                              value={plan.BonusDays}
                              min={0}
                              step={1}
                              onChange={(nextVal) => {
                                const updated = [...gymPlansDraft];
                                updated[idx] = { ...plan, BonusDays: nextVal };
                                setGymPlansDraft(updated);
                              }}
                            />
                          </div>
                          <div>
                            <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                              أيام الإيقاف المسموحة
                            </label>
                            <LifeGymNumberStepper
                              ariaLabel={`أيام الإيقاف المسموحة لباقة ${plan.name}`}
                              value={plan.maxPauseDaysTotal}
                              min={0}
                              step={1}
                              onChange={(nextVal) => {
                                const updated = [...gymPlansDraft];
                                updated[idx] = {
                                  ...plan,
                                  maxPauseDaysTotal: nextVal,
                                };
                                setGymPlansDraft(updated);
                              }}
                            />
                          </div>
                          <div>
                            <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                              مرات الإيقاف
                            </label>
                            <LifeGymNumberStepper
                              ariaLabel={`مرات الإيقاف لباقة ${plan.name}`}
                              value={plan.maxPauseCount}
                              min={0}
                              step={1}
                              onChange={(nextVal) => {
                                const updated = [...gymPlansDraft];
                                updated[idx] = { ...plan, maxPauseCount: nextVal };
                                setGymPlansDraft(updated);
                              }}
                            />
                          </div>
                        </div>

                        {/* Live Preview of Visible Card Content & Separated Offer Period Box */}
                        <div className="pt-2.5 border-t border-[#334238] space-y-2 text-[11px]">
                          <div className="text-[#A6B5AA] font-bold">المحتوى الظاهر على البطاقة:</div>
                          <ul className="space-y-1.5 text-[#A6B5AA]">
                            {showAccess && (
                              <li className="flex items-center gap-1.5 text-white">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                                <span className="truncate">{accessText}</span>
                              </li>
                            )}
                            {showPause && (
                              <li className="flex items-center gap-1.5 text-white">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                                <span>
                                  {plan.allowPause
                                    ? `إمكانية الإيقاف المؤقت: ${plan.maxPauseCount} مرات (${plan.maxPauseDaysTotal} يوم)`
                                    : 'الباقة لا تشمل خاصية الإيقاف المؤقت'}
                                </span>
                              </li>
                            )}
                          </ul>

                          {/* Distinct Separated Non-Overflowing Offer Period Banner */}
                          <OfferPeriodBadge
                            mode={offerMode}
                            startsAt={plan.offerStartsAt}
                            endsAt={plan.offerEndsAt}
                            compact
                          />
                        </div>
                      </div>

                      {/* Expandable Card Content Controller Panel */}
                      {isContentOpen && (
                        <div className="p-3.5 rounded-2xl bg-[#18261C] border border-[#39A751]/50 space-y-3 text-xs">
                          <div className="font-black text-[#39A751] pb-1.5 border-b border-[#334238]">
                            إعدادات المحتوى الظاهر على البطاقة
                          </div>

                          {/* 1. Access Text Control */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-[#A6B5AA] font-bold">بنود الدخول والمرافق</label>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...gymPlansDraft];
                                  updated[idx] = { ...plan, showAccessText: !showAccess };
                                  setGymPlansDraft(updated);
                                }}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                                  showAccess
                                    ? 'bg-[#39A751]/20 text-[#39A751] border-[#39A751]/40'
                                    : 'bg-[#0A0D0B] text-[#A6B5AA] border-[#334238]'
                                }`}
                              >
                                {showAccess ? 'ظاهر' : 'مخفي'}
                              </button>
                            </div>
                            <input
                              type="text"
                              value={accessText}
                              onChange={(e) => {
                                const updated = [...gymPlansDraft];
                                updated[idx] = { ...plan, cardAccessText: e.target.value };
                                setGymPlansDraft(updated);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-xs"
                            />
                          </div>

                          {/* 2. Pause Info Control */}
                          <div className="space-y-1.5 pt-2 border-t border-[#334238]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#A6B5AA] font-bold">سطر الإيقاف المؤقت</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updated = [...gymPlansDraft];
                                    updated[idx] = { ...plan, allowPause: !plan.allowPause };
                                    setGymPlansDraft(updated);
                                  }}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                                    plan.allowPause
                                      ? 'bg-[#39A751]/20 text-[#39A751] border-[#39A751]/40'
                                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                  }`}
                                >
                                  {plan.allowPause ? 'مسموح' : 'غير مسموح'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updated = [...gymPlansDraft];
                                    updated[idx] = { ...plan, showPauseInfo: !showPause };
                                    setGymPlansDraft(updated);
                                  }}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                                    showPause
                                      ? 'bg-[#39A751]/20 text-[#39A751] border-[#39A751]/40'
                                      : 'bg-[#0A0D0B] text-[#A6B5AA] border-[#334238]'
                                  }`}
                                >
                                  {showPause ? 'ظاهر' : 'مخفي'}
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* 3. Offer Period Mode & Dates Control */}
                          <div className="space-y-2 pt-2 border-t border-[#334238]">
                            <label className="text-[#A6B5AA] block font-bold">
                              طريقة عرض فترة العرض
                            </label>
                            <LifeGymSelect
                              ariaLabel={`طريقة عرض فترة العرض لباقة ${plan.name}`}
                              value={offerMode}
                              onChange={(val) => {
                                const updated = [...gymPlansDraft];
                                updated[idx] = {
                                  ...plan,
                                  offerDisplayMode: val as OfferDisplayMode,
                                };
                                setGymPlansDraft(updated);
                              }}
                              options={[
                                {
                                  value: 'range',
                                  label: 'فترة العرض: من تاريخ إلى تاريخ',
                                },
                                {
                                  value: 'until_date',
                                  label: 'العرض صالح حتى : تاريخ الانتهاء',
                                },
                                {
                                  value: 'limited_time',
                                  label: 'العرض لفترة محدودة (بدون تاريخ)',
                                },
                                {
                                  value: 'hidden',
                                  label: 'إخفاء فترة العرض',
                                },
                              ]}
                            />

                            {offerMode === 'range' && (
                              <div className="grid grid-cols-2 gap-2 pt-1">
                                <div>
                                  <label className="text-[10px] text-[#A6B5AA] block mb-1">
                                    بداية العرض
                                  </label>
                                  <input
                                    type="date"
                                    value={plan.offerStartsAt}
                                    onChange={(e) => {
                                      const updated = [...gymPlansDraft];
                                      updated[idx] = { ...plan, offerStartsAt: e.target.value };
                                      setGymPlansDraft(updated);
                                    }}
                                    className="w-full px-2 py-1.5 rounded-lg bg-[#0A0D0B] border border-[#334238] text-white text-[11px] tabular-nums"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-[#A6B5AA] block mb-1">
                                    نهاية العرض
                                  </label>
                                  <input
                                    type="date"
                                    value={plan.offerEndsAt}
                                    onChange={(e) => {
                                      const updated = [...gymPlansDraft];
                                      updated[idx] = { ...plan, offerEndsAt: e.target.value };
                                      setGymPlansDraft(updated);
                                    }}
                                    className="w-full px-2 py-1.5 rounded-lg bg-[#0A0D0B] border border-[#334238] text-white text-[11px] tabular-nums"
                                  />
                                </div>
                              </div>
                            )}

                            {offerMode === 'until_date' && (
                              <div className="pt-1">
                                <label className="text-[10px] text-[#A6B5AA] block mb-1">
                                  العرض صالح حتى تاريخ
                                </label>
                                <input
                                  type="date"
                                  value={plan.offerEndsAt}
                                  onChange={(e) => {
                                    const updated = [...gymPlansDraft];
                                    updated[idx] = { ...plan, offerEndsAt: e.target.value };
                                    setGymPlansDraft(updated);
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0A0D0B] border border-[#334238] text-white text-xs tabular-nums"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Bottom Buttons on Each Card: Control Visible Card Content + Save Button */}
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCardContentPlanId(isContentOpen ? null : plan.id)
                          }
                          className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 border transition-all ${
                            isContentOpen
                              ? 'bg-[#334238] text-white border-[#39A751]'
                              : 'bg-[#18261C] hover:bg-[#334238] text-[#39A751] border-[#39A751]/50'
                          }`}
                        >
                          <Settings className="w-4 h-4 shrink-0" />
                          <span>
                            {isContentOpen
                              ? 'إغلاق التحكم في محتوى البطاقة'
                              : 'التحكم في المحتوى الظاهر على البطاقة'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateCmsAndPlans({
                              gymPlans: gymPlansDraft,
                              sportsPlans: sportsPlansDraft,
                            })
                          }
                          className="w-full py-2 px-3 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-black transition-colors"
                        >
                          حفظ التعديلات
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Martial Arts Plans Editor (Section 13 & 14) */}
            <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-black text-white">
                  إدارة باقات الألعاب القتالية (اسم الاشتراك، الأيام الإضافية، الإظهار والإخفاء، الأسعار، والتحكم في محتوى البطاقة)
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateCmsAndPlans({
                      gymPlans: gymPlansDraft,
                      sportsPlans: sportsPlansDraft,
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-xs"
                >
                  حفظ تعديلات الباقات
                </button>
              </div>
              {sportsPlansDraft.map((spPlan, idx) => {
                const isContentOpen = expandedCardContentPlanId === spPlan.id;
                const offerMode: OfferDisplayMode = spPlan.offerDisplayMode ?? 'range';
                const showAccess = spPlan.showAccessText ?? true;
                const accessText =
                  spPlan.cardAccessText ?? 'تدريب بإشراف مدربين معتمدين دولياً';
                const showPause = spPlan.showPauseInfo ?? true;

                return (
                  <div
                    key={spPlan.id}
                    className={`p-5 rounded-2xl bg-[#202A23] border transition-all space-y-4 text-xs ${
                      spPlan.isPublished
                        ? 'border-[#334238]'
                        : 'border-amber-500/40 opacity-75'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#334238]">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`text-xs font-extrabold ${
                            spPlan.isPublished ? 'text-[#39A751]' : 'text-amber-400'
                          }`}
                        >
                          {spPlan.name} — {spPlan.isPublished ? 'ظاهر في الموقع' : 'مخفي من الموقع'}
                        </span>
                        <SubscriptionPriceBadge
                          currentPrice={spPlan.priceSar}
                          previousPrice={spPlan.previousPriceSar}
                          variant="box"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = [...sportsPlansDraft];
                          updated[idx] = { ...spPlan, isPublished: !spPlan.isPublished };
                          setSportsPlansDraft(updated);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
                          spPlan.isPublished
                            ? 'bg-[#18261C] hover:bg-amber-500/20 text-[#A6B5AA] hover:text-amber-300 border border-[#334238]'
                            : 'bg-[#39A751] text-[#0A0D0B]'
                        }`}
                      >
                        {spPlan.isPublished ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>إخفاء الباقة</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>إظهار الباقة</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
                      <div>
                        <label className="text-[#A6B5AA] block mb-1.5 font-bold">اسم الاشتراك</label>
                        <input
                          type="text"
                          aria-label={`اسم الاشتراك لباقة الألعاب القتالية ${idx + 1}`}
                          value={spPlan.name}
                          onChange={(e) => {
                            const updated = [...sportsPlansDraft];
                            updated[idx] = { ...spPlan, name: e.target.value };
                            setSportsPlansDraft(updated);
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white font-black"
                        />
                      </div>
                      <div>
                        <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                          السعر الحالي (بعد الخصم)
                        </label>
                        <LifeGymNumberStepper
                          ariaLabel={`السعر الحالي لباقة ${spPlan.name}`}
                          value={spPlan.priceSar}
                          min={0}
                          step={10}
                          onChange={(nextVal) => {
                            const updated = [...sportsPlansDraft];
                            updated[idx] = { ...spPlan, priceSar: nextVal };
                            setSportsPlansDraft(updated);
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                          السعر السابق (قبل الخصم)
                        </label>
                        <LifeGymNumberStepper
                          ariaLabel={`السعر السابق لباقة ${spPlan.name}`}
                          value={spPlan.previousPriceSar}
                          min={0}
                          step={10}
                          onChange={(nextVal) => {
                            const updated = [...sportsPlansDraft];
                            updated[idx] = { ...spPlan, previousPriceSar: nextVal };
                            setSportsPlansDraft(updated);
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-[#39A751] block mb-1.5 font-extrabold">
                          الأيام الإضافية (يوم)
                        </label>
                        <LifeGymNumberStepper
                          ariaLabel={`الأيام الإضافية لباقة ${spPlan.name}`}
                          value={spPlan.BonusDays ?? 0}
                          min={0}
                          step={1}
                          onChange={(nextVal) => {
                            const updated = [...sportsPlansDraft];
                            updated[idx] = { ...spPlan, BonusDays: nextVal };
                            setSportsPlansDraft(updated);
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                          رصيد الحصص للباقة
                        </label>
                        <LifeGymNumberStepper
                          ariaLabel={`رصيد الحصص لباقة ${spPlan.name}`}
                          value={spPlan.totalSessions}
                          min={1}
                          step={1}
                          onChange={(val) => {
                            const updated = [...sportsPlansDraft];
                            updated[idx] = {
                              ...spPlan,
                              totalSessions: val,
                              periodSessionsLimit: val,
                            };
                            setSportsPlansDraft(updated);
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                          نوع رصيد الحصص
                        </label>
                        <LifeGymSelect
                          ariaLabel="نوع رصيد الحصص"
                          value={spPlan.balanceType}
                          onChange={(val) => {
                            const updated = [...sportsPlansDraft];
                            updated[idx] = {
                              ...spPlan,
                              balanceType: val as SessionBalanceType,
                            };
                            setSportsPlansDraft(updated);
                          }}
                          options={[
                            { value: 'monthly', label: 'رصيد شهري' },
                            { value: 'weekly', label: 'رصيد أسبوعي' },
                            { value: 'total_duration', label: 'رصيد إجمالي طوال المدة' },
                          ]}
                        />
                      </div>
                      <div>
                        <label className="text-[#A6B5AA] block mb-1.5 font-bold">
                          الحد الأقصى لعمر المستفيد
                        </label>
                        <LifeGymNumberStepper
                          ariaLabel={`الحد الأقصى لعمر المستفيد في باقة ${spPlan.name}`}
                          value={spPlan.maxAgeYears}
                          min={3}
                          max={99}
                          step={1}
                          onChange={(nextVal) => {
                            const updated = [...sportsPlansDraft];
                            updated[idx] = { ...spPlan, maxAgeYears: nextVal };
                            setSportsPlansDraft(updated);
                          }}
                        />
                      </div>
                    </div>

                    {/* Preview of Visible Card Content & Separated Offer Period Banner */}
                    <div className="pt-3 border-t border-[#334238] grid grid-cols-1 lg:grid-cols-12 items-center gap-3">
                      <div className="lg:col-span-7 flex flex-wrap items-center gap-4 text-xs">
                        {showAccess && (
                          <span className="flex items-center gap-1.5 text-white">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                            <span>{accessText}</span>
                          </span>
                        )}
                        {showPause && (
                          <span className="flex items-center gap-1.5 text-white">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                            <span>
                              {spPlan.allowPause
                                ? `إمكانية الإيقاف المؤقت: ${spPlan.maxPauseCount} مرات (${spPlan.maxPauseDaysTotal} يوم)`
                                : 'الباقة لا تشمل خاصية الإيقاف المؤقت'}
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="lg:col-span-5">
                        <OfferPeriodBadge
                          mode={offerMode}
                          startsAt={spPlan.offerStartsAt}
                          endsAt={spPlan.offerEndsAt}
                          compact
                        />
                      </div>
                    </div>

                    {/* Expandable Card Content Controller Panel for Martial Arts */}
                    {isContentOpen && (
                      <div className="p-4 rounded-2xl bg-[#18261C] border border-[#39A751]/50 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        {/* 1. Access Text Control */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[#A6B5AA] font-bold">سطر المميزات والوصول</label>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = [...sportsPlansDraft];
                                updated[idx] = { ...spPlan, showAccessText: !showAccess };
                                setSportsPlansDraft(updated);
                              }}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                                showAccess
                                  ? 'bg-[#39A751]/20 text-[#39A751] border-[#39A751]/40'
                                  : 'bg-[#0A0D0B] text-[#A6B5AA] border-[#334238]'
                              }`}
                            >
                              {showAccess ? 'ظاهر' : 'مخفي'}
                            </button>
                          </div>
                          <input
                            type="text"
                            value={accessText}
                            onChange={(e) => {
                              const updated = [...sportsPlansDraft];
                              updated[idx] = { ...spPlan, cardAccessText: e.target.value };
                              setSportsPlansDraft(updated);
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white"
                          />
                        </div>

                        {/* 2. Pause Info Control */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#A6B5AA] font-bold">سطر الإيقاف المؤقت</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...sportsPlansDraft];
                                  updated[idx] = { ...spPlan, allowPause: !spPlan.allowPause };
                                  setSportsPlansDraft(updated);
                                }}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                                  spPlan.allowPause
                                    ? 'bg-[#39A751]/20 text-[#39A751] border-[#39A751]/40'
                                    : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                }`}
                              >
                                {spPlan.allowPause ? 'مسموح' : 'غير مسموح'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...sportsPlansDraft];
                                  updated[idx] = { ...spPlan, showPauseInfo: !showPause };
                                  setSportsPlansDraft(updated);
                                }}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                                  showPause
                                    ? 'bg-[#39A751]/20 text-[#39A751] border-[#39A751]/40'
                                    : 'bg-[#0A0D0B] text-[#A6B5AA] border-[#334238]'
                                }`}
                              >
                                {showPause ? 'ظاهر' : 'مخفي'}
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[10px] text-[#A6B5AA] block mb-1">
                                مرات الإيقاف
                              </label>
                              <LifeGymNumberStepper
                                ariaLabel={`مرات الإيقاف لباقة ${spPlan.name}`}
                                value={spPlan.maxPauseCount}
                                min={0}
                                step={1}
                                onChange={(nextVal) => {
                                  const updated = [...sportsPlansDraft];
                                  updated[idx] = { ...spPlan, maxPauseCount: nextVal };
                                  setSportsPlansDraft(updated);
                                }}
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[#A6B5AA] block mb-1">
                                أيام الإيقاف
                              </label>
                              <LifeGymNumberStepper
                                ariaLabel={`أيام الإيقاف لباقة ${spPlan.name}`}
                                value={spPlan.maxPauseDaysTotal}
                                min={0}
                                step={1}
                                onChange={(nextVal) => {
                                  const updated = [...sportsPlansDraft];
                                  updated[idx] = { ...spPlan, maxPauseDaysTotal: nextVal };
                                  setSportsPlansDraft(updated);
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* 3. Offer Period Mode & Dates Control */}
                        <div className="space-y-2">
                          <label className="text-[#A6B5AA] block font-bold">
                            طريقة عرض فترة العرض
                          </label>
                          <LifeGymSelect
                            ariaLabel={`طريقة عرض فترة العرض لباقة ${spPlan.name}`}
                            value={offerMode}
                            onChange={(val) => {
                              const updated = [...sportsPlansDraft];
                              updated[idx] = {
                                ...spPlan,
                                offerDisplayMode: val as OfferDisplayMode,
                              };
                              setSportsPlansDraft(updated);
                            }}
                            options={[
                              {
                                value: 'range',
                                label: 'فترة العرض: من تاريخ إلى تاريخ',
                              },
                              {
                                value: 'until_date',
                                label: 'العرض صالح حتى : تاريخ الانتهاء',
                              },
                              {
                                value: 'limited_time',
                                label: 'العرض لفترة محدودة (بدون تاريخ)',
                              },
                              {
                                value: 'hidden',
                                label: 'إخفاء فترة العرض',
                              },
                            ]}
                          />
                          {offerMode === 'range' && (
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="date"
                                value={spPlan.offerStartsAt}
                                onChange={(e) => {
                                  const updated = [...sportsPlansDraft];
                                  updated[idx] = { ...spPlan, offerStartsAt: e.target.value };
                                  setSportsPlansDraft(updated);
                                }}
                                className="w-full px-2 py-1.5 rounded-lg bg-[#0A0D0B] border border-[#334238] text-white text-[11px] tabular-nums"
                              />
                              <input
                                type="date"
                                value={spPlan.offerEndsAt}
                                onChange={(e) => {
                                  const updated = [...sportsPlansDraft];
                                  updated[idx] = { ...spPlan, offerEndsAt: e.target.value };
                                  setSportsPlansDraft(updated);
                                }}
                                className="w-full px-2 py-1.5 rounded-lg bg-[#0A0D0B] border border-[#334238] text-white text-[11px] tabular-nums"
                              />
                            </div>
                          )}
                          {offerMode === 'until_date' && (
                            <input
                              type="date"
                              value={spPlan.offerEndsAt}
                              onChange={(e) => {
                                const updated = [...sportsPlansDraft];
                                updated[idx] = { ...spPlan, offerEndsAt: e.target.value };
                                setSportsPlansDraft(updated);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0A0D0B] border border-[#334238] text-white text-xs tabular-nums"
                            />
                          )}
                        </div>
                      </div>
                    )}

                    {/* Bottom Buttons on Martial Arts Card: Control Visible Card Content + Save Button */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCardContentPlanId(isContentOpen ? null : spPlan.id)
                        }
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 border transition-all ${
                          isContentOpen
                            ? 'bg-[#334238] text-white border-[#39A751]'
                            : 'bg-[#18261C] hover:bg-[#334238] text-[#39A751] border-[#39A751]/50'
                        }`}
                      >
                        <Settings className="w-4 h-4 shrink-0" />
                        <span>
                          {isContentOpen
                            ? 'إغلاق التحكم في محتوى البطاقة'
                            : 'التحكم في المحتوى الظاهر على البطاقة'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateCmsAndPlans({
                            gymPlans: gymPlansDraft,
                            sportsPlans: sportsPlansDraft,
                          })
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-black transition-colors"
                      >
                        حفظ تعديلات الباقة
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 8: WEBSITE CMS (إدارة محتوى الموقع — حفظ يدوي عبر زر الحفظ فقط + روابط التواصل الاجتماعي)
           ========================================================= */}
        {mainTab === 'cms' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-white">
                  نظام إدارة محتوى الموقع العام والشعار وروابط التواصل (CMS)
                </h2>
                <p className="text-xs text-[#A6B5AA]">
                  قم بتعديل بيانات ومحتوى الموقع واللوجو وروابط التواصل الاجتماعي، ثم اضغط على «حفظ ونشر تعديلات الموقع» لتنعكس التغييرات فوراً على الموقع.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleUpdateCmsAndPlans({ cmsContent: cmsDraft })}
                className="px-5 py-2.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-xs sm:text-sm"
              >
                حفظ ونشر تعديلات الموقع
              </button>
            </div>

            {/* Dedicated Section: Change Logo Inside Frame Only + Show/Hide/Edit Brand Name Beside Logo */}
            <div className="p-5 rounded-2xl bg-[#202A23] border border-[#39A751]/50 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#334238]">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white">
                    إعدادات الشعار (تغيير اللوجو داخل الإطار فقط) والاسم بجانب اللوجو
                  </h3>
                  <p className="text-xs text-[#A6B5AA] mt-0.5">
                    الإطار الأخضر المميز يظل ثابتًا دائمًا؛ يمكنك تغيير الصورة أو الأيقونة داخل الإطار فقط، والتحكم في إظهار أو إخفاء أو تعديل الاسم بجانب اللوجو، ثم الضغط على زر الحفظ.
                  </p>
                </div>

                {/* Live Preview Box */}
                <div className="px-4 py-2.5 rounded-2xl bg-[#0A0D0B] border border-[#334238] flex items-center gap-3">
                  <span className="text-[11px] font-bold text-[#A6B5AA]">معاينة شعار الموقع (إطار دائري):</span>
                  <LifeGymLogo
                    variant="public"
                    customLogoUrl={cmsDraft.customLogoUrl ?? ''}
                    brandNameText={cmsDraft.brandNameText ?? 'LIFE GYM | لايف جيم'}
                    showBrandName={cmsDraft.showBrandName ?? true}
                    publicLogoScaleOverride={cmsDraft.publicLogoScale ?? 46}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                {/* 1. Control Logo Inside the Permanent Frame + Website Logo Size Slider */}
                <div className="p-4 rounded-2xl bg-[#18261C] border border-[#334238] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-[#39A751]">
                      1. اللوجو داخل الإطار وحجم اللوجو للموقع العام
                    </span>
                    {cmsDraft.customLogoUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setCmsDraft({ ...cmsDraft, customLogoUrl: '' });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0A0D0B] hover:bg-red-950/60 text-[#A6B5AA] hover:text-red-300 border border-[#334238] text-[11px] font-bold transition-colors"
                      >
                        استعادة الشعار الافتراضي
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="block text-[#A6B5AA] font-bold">
                      رفع صورة شعار جديدة من جهازك (توضع داخل الإطار):
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-xs inline-flex items-center gap-1.5 transition-colors">
                        <Plus className="w-3.5 h-3.5" />
                        <span>اختيار صورة اللوجو من الجهاز</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                setCmsDraft({
                                  ...cmsDraft,
                                  customLogoUrl: reader.result,
                                });
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#334238]">
                    <label className="block text-[#A6B5AA] font-bold">
                      أو أدخل رابط مباشر لصورة اللوجو داخل الإطار:
                    </label>
                    <input
                      dir="ltr"
                      type="text"
                      aria-label="رابط صورة اللوجو داخل الإطار"
                      placeholder="https://example.com/logo-icon.png"
                      value={cmsDraft.customLogoUrl ?? ''}
                      onChange={(e) => {
                        setCmsDraft({ ...cmsDraft, customLogoUrl: e.target.value });
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-xs text-left"
                    />
                  </div>

                  {/* Website Circular Logo + Frame Scale Slider (Website ONLY, Admin Logo Unaffected) */}
                  <div className="space-y-2 pt-3 border-t border-[#334238]">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="public-logo-scale-slider" className="text-[#39A751] font-extrabold">
                        شريط التحكم في حجم اللوجو والإطار الدائري (للموقع العام فقط):
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-[#0A0D0B] border border-[#39A751]/50 text-[#39A751] font-black tabular-nums">
                          {cmsDraft.publicLogoScale ?? 46}px
                        </span>
                        <button
                          type="button"
                          onClick={() => setCmsDraft({ ...cmsDraft, publicLogoScale: 46 })}
                          className="text-[11px] text-[#A6B5AA] hover:text-white underline"
                        >
                          الحجم الافتراضي
                        </button>
                      </div>
                    </div>
                    <input
                      id="public-logo-scale-slider"
                      type="range"
                      min={32}
                      max={160}
                      step={2}
                      aria-label="شريط سحب للتحكم في حجم اللوجو بالتكبير والتصغير للموقع فقط"
                      value={cmsDraft.publicLogoScale ?? 46}
                      onChange={(e) =>
                        setCmsDraft({
                          ...cmsDraft,
                          publicLogoScale: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#39A751] cursor-pointer"
                    />
                    <p className="text-[11px] text-[#A6B5AA]">
                      يكبر ويصغر الإطار الدائري مع اللوجو في الموقع العام فقط، ولا يتأثر اللوجو الموجود في لوحة التحكم.
                    </p>
                  </div>
                </div>

                {/* 2. Control Brand Name Next to Logo (Show / Hide / Edit) */}
                <div className="p-4 rounded-2xl bg-[#18261C] border border-[#334238] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-[#39A751]">
                      2. الاسم المكتوب بجانب اللوجو (إظهار / إخفاء / تعديل)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextShow = !(cmsDraft.showBrandName ?? true);
                        setCmsDraft({ ...cmsDraft, showBrandName: nextShow });
                      }}
                      className={`px-3 py-1 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 border transition-colors ${
                        (cmsDraft.showBrandName ?? true)
                          ? 'bg-[#39A751]/20 text-[#39A751] border-[#39A751]/50'
                          : 'bg-[#0A0D0B] text-amber-400 border-amber-500/40'
                      }`}
                    >
                      {(cmsDraft.showBrandName ?? true) ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>الاسم ظاهر بجانب اللوجو (اضغط للإخفاء)</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>الاسم مخفي (اضغط للإظهار)</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[#A6B5AA] font-bold">
                      تعديل النص المكتوب بجانب اللوجو:
                    </label>
                    <input
                      type="text"
                      aria-label="الاسم المكتوب بجانب اللوجو"
                      placeholder="LIFE GYM | لايف جيم"
                      value={cmsDraft.brandNameText ?? 'LIFE GYM | لايف جيم'}
                      onChange={(e) => {
                        setCmsDraft({ ...cmsDraft, brandNameText: e.target.value });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white font-black text-sm"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[11px] text-[#A6B5AA]">
                    <span>اضغط على «حفظ ونشر تعديلات الموقع» لاعتماد التعديلات فوراً.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCmsDraft({
                          ...cmsDraft,
                          brandNameText: 'LIFE GYM | لايف جيم',
                          showBrandName: true,
                        });
                      }}
                      className="text-[#39A751] hover:underline font-bold"
                    >
                      استعادة الاسم الافتراضي
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-[#A6B5AA] mb-1">عنوان Hero الرئيسي</label>
                <input
                  type="text"
                  value={cmsDraft.heroTitle}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, heroTitle: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-[#A6B5AA] mb-1">العنوان الفرعي في Hero</label>
                <input
                  type="text"
                  value={cmsDraft.heroSubtitle}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, heroSubtitle: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold text-[#A6B5AA] mb-1">نص قسم «من نحن»</label>
                <textarea
                  rows={3}
                  value={cmsDraft.aboutDescription}
                  onChange={(e) =>
                    setCmsDraft({ ...cmsDraft, aboutDescription: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-[#A6B5AA] mb-1">العنوان الرسمي في التواصل</label>
                <input
                  type="text"
                  value={cmsDraft.addressText}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, addressText: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-[#A6B5AA] mb-1">رقم الجوال للتواصل</label>
                <input
                  type="text"
                  value={cmsDraft.phoneLocal}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, phoneLocal: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white tabular-nums"
                />
              </div>
            </div>

            {/* Social Media Links Management Section (فيس بوك - انستجرام - تيك توك - سناب شات - ثريدز - واتساب) */}
            <div className="p-5 rounded-2xl bg-[#202A23] border border-[#39A751]/50 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#334238]">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white">
                    روابط مواقع التواصل الاجتماعي (فيس بوك · انستجرام · تيك توك · سناب شات · ثريدز · واتساب)
                  </h3>
                  <p className="text-xs text-[#A6B5AA] mt-0.5">
                    أضف أو عدل روابط حسابات نادي لايف جيم على منصات التواصل الاجتماعي، ثم اضغط على «حفظ ونشر تعديلات الموقع».
                  </p>
                </div>
                <SocialMediaIconsBar linksOverride={cmsDraft.socialLinks} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                {[
                  {
                    key: 'facebook' as const,
                    label: 'رابط فيس بوك (Facebook)',
                    placeholder: 'https://facebook.com/lifegym.sa',
                  },
                  {
                    key: 'instagram' as const,
                    label: 'رابط انستجرام (Instagram)',
                    placeholder: 'https://instagram.com/lifegym.sa',
                  },
                  {
                    key: 'tiktok' as const,
                    label: 'رابط تيك توك (TikTok)',
                    placeholder: 'https://tiktok.com/@lifegym.sa',
                  },
                  {
                    key: 'snapchat' as const,
                    label: 'رابط سناب شات (Snapchat)',
                    placeholder: 'https://snapchat.com/add/lifegym.sa',
                  },
                  {
                    key: 'threads' as const,
                    label: 'رابط ثريدز (Threads)',
                    placeholder: 'https://threads.net/@lifegym.sa',
                  },
                  {
                    key: 'whatsapp' as const,
                    label: 'رابط واتساب (WhatsApp)',
                    placeholder: 'https://wa.me/966554155728',
                  },
                ].map((platform) => {
                  const currentSocial = cmsDraft.socialLinks || {
                    facebook: 'https://facebook.com/lifegym.sa',
                    instagram: 'https://instagram.com/lifegym.sa',
                    tiktok: 'https://tiktok.com/@lifegym.sa',
                    snapchat: 'https://snapchat.com/add/lifegym.sa',
                    threads: 'https://threads.net/@lifegym.sa',
                    whatsapp: 'https://wa.me/966554155728',
                  };
                  return (
                    <div key={platform.key}>
                      <label className="block font-bold text-[#A6B5AA] mb-1.5">
                        {platform.label}
                      </label>
                      <input
                        dir="ltr"
                        type="text"
                        placeholder={platform.placeholder}
                        value={currentSocial[platform.key] || ''}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            socialLinks: {
                              ...currentSocial,
                              [platform.key]: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-left"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Add / Delete / Reorder "Why Life Gym?" Features */}
            <div className="pt-4 border-t border-[#334238] space-y-3">
              <h3 className="text-sm font-black text-white">
                بطاقات «لماذا لايف جيم؟» (إضافة / تعديل / حذف)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cmsDraft.features.map((feat) => (
                  <div
                    key={feat.id}
                    className="p-3.5 rounded-2xl bg-[#202A23] border border-[#334238] flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">{feat.title}</div>
                      <p className="text-[11px] text-[#A6B5AA] mt-0.5">{feat.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const filtered = cmsDraft.features.filter((f) => f.id !== feat.id);
                        setCmsDraft({ ...cmsDraft, features: filtered });
                      }}
                      aria-label={`حذف ميزة ${feat.title}`}
                      className="p-1.5 rounded-lg bg-red-950/50 text-red-400 hover:bg-red-900"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <input
                  type="text"
                  placeholder="عنوان الميزة الجديدة"
                  value={newFeatureTitle}
                  onChange={(e) => setNewFeatureTitle(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] text-xs text-white flex-1"
                />
                <input
                  type="text"
                  placeholder="وصف الميزة"
                  value={newFeatureDesc}
                  onChange={(e) => setNewFeatureDesc(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] text-xs text-white flex-1"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newFeatureTitle.trim()) return;
                    const nextFeat = {
                      id: `feat_${Date.now()}`,
                      title: newFeatureTitle.trim(),
                      description: newFeatureDesc.trim() || 'ميزة رياضية معتمدة في لايف جيم',
                      iconName: 'Dumbbell',
                      order: cmsDraft.features.length + 1,
                    };
                    const updated = [...cmsDraft.features, nextFeat];
                    setCmsDraft({ ...cmsDraft, features: updated });
                    setNewFeatureTitle('');
                    setNewFeatureDesc('');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#18261C] hover:bg-[#334238] border border-[#39A751]/60 text-[#39A751] text-xs font-extrabold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة ميزة للمسودة</span>
                </button>
              </div>
            </div>

            {/* Bottom Save Button for Website CMS */}
            <div className="pt-4 border-t border-[#334238] flex justify-end">
              <button
                type="button"
                onClick={() => handleUpdateCmsAndPlans({ cmsContent: cmsDraft })}
                className="px-6 py-3 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-xs sm:text-sm flex items-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>حفظ ونشر تعديلات الموقع</span>
              </button>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 8.5: CUSTOMER INQUIRIES (استفسارات العملاء — نموذج «ارسل استفسارك»)
           ========================================================= */}
        {mainTab === 'inquiries' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-white">
                  استفسارات العملاء الواردة من نموذج «ارسل استفسارك» ({state.contactInquiries.length})
                </h2>
                <p className="text-xs text-[#A6B5AA] mt-0.5">
                  جميع الرسائل والاستفسارات المرسلة من الزوار والعملاء عبر نموذج «ارسل استفسارك» في الموقع العام مع إمكانية الرد المباشر عبر واتساب أو الاتصال.
                </p>
              </div>
              {renderViewModeToolbar('استفسارات العملاء')}
            </div>

            {state.contactInquiries.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[#202A23] border border-[#334238] text-center text-sm text-[#A6B5AA]">
                لا توجد استفسارات واردة حالياً.
              </div>
            ) : currentViewMode === 'table' ? (
              <div className="lifegym-table-scroll">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-[#334238] text-[#A6B5AA] bg-[#18261C]/50">
                      <th className="py-3 px-4">اسم العميل</th>
                      <th className="py-3 px-4">رقم الجوال</th>
                      <th className="py-3 px-4">موضوع الاستفسار</th>
                      <th className="py-3 px-4">تفاصيل الرسالة</th>
                      <th className="py-3 px-4">تاريخ الإرسال</th>
                      <th className="py-3 px-4">الحالة</th>
                      <th className="py-3 px-4">التواصل السريع</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#334238]/60">
                    {state.contactInquiries.map((inq) => (
                      <tr key={inq.id} className="hover:bg-[#202A23]/70">
                        <td className="py-3 px-4 font-extrabold text-white">{inq.fullName}</td>
                        <td
                          dir="ltr"
                          className="py-3 px-4 text-left tabular-nums font-bold text-[#39A751]"
                        >
                          {inq.phone}
                        </td>
                        <td className="py-3 px-4 font-bold text-white">{inq.subject}</td>
                        <td className="py-3 px-4 text-[#A6B5AA] max-w-md leading-relaxed">
                          {inq.message}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-[#A6B5AA]">
                          {inq.createdAt.slice(0, 10)}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 rounded-lg bg-[#18261C] border border-[#39A751]/40 text-[#39A751] font-extrabold text-[11px]">
                            {inq.status === 'new' ? 'جديد' : 'تم الرد'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <a
                              href={`https://wa.me/${inq.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                                `مرحباً ${inq.fullName}، بخصوص استفسارك في نادي لايف جيم حول (${inq.subject}): `
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-xs flex items-center gap-1 whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>رد واتساب</span>
                            </a>
                            <a
                              href={`tel:${inq.phone}`}
                              className="px-2.5 py-1.5 rounded-xl bg-[#18261C] hover:bg-[#334238] border border-[#334238] text-white font-bold text-xs whitespace-nowrap"
                            >
                              اتصال
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="lifegym-gym-memberships-grid">
                {state.contactInquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] hover:border-[#39A751]/70 flex flex-col justify-between gap-3 transition-all"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#18261C] border border-[#39A751]/50 text-[10px] font-black text-[#39A751]">
                          {inq.status === 'new' ? 'استفسار جديد' : 'تم التواصل'}
                        </span>
                        <span className="text-[11px] text-[#A6B5AA] tabular-nums">
                          {inq.createdAt.slice(0, 10)}
                        </span>
                      </div>

                      <div>
                        <div className="text-sm font-black text-white">{inq.fullName}</div>
                        <div
                          dir="ltr"
                          className="text-xs font-extrabold text-[#39A751] text-right tabular-nums mt-0.5"
                        >
                          {inq.phone}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-[#18261C]/90 border border-[#334238] space-y-1.5">
                        <div className="text-xs font-extrabold text-white">{inq.subject}</div>
                        <p className="text-[11px] text-[#A6B5AA] leading-relaxed">
                          {inq.message}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#334238] flex items-center gap-2">
                      <a
                        href={`https://wa.me/${inq.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          `مرحباً ${inq.fullName}، بخصوص استفسارك في نادي لايف جيم حول (${inq.subject}): `
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 px-3 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>رد عبر واتساب</span>
                      </a>
                      <a
                        href={`tel:${inq.phone}`}
                        className="py-2 px-3 rounded-xl bg-[#18261C] hover:bg-[#334238] border border-[#334238] text-white font-bold text-xs text-center transition-colors"
                      >
                        اتصال
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =========================================================
            TAB 9: REPORTS & EXPIRING MEMBERSHIPS <= 15 DAYS (القسم 21 و 27)
           ========================================================= */}
        {mainTab === 'reports' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-5 rounded-3xl bg-[#1B251E] border border-[#334238]">
                <div className="text-xs text-[#A6B5AA]">
                  إجمالي المدفوعات المؤكدة فقط (لا يشمل الطلبات المعلقة)
                </div>
                <div className="text-3xl font-black text-[#39A751] tabular-nums mt-1">
                  {confirmedRevenueTotal} ريال
                </div>
              </div>
              <div className="p-5 rounded-3xl bg-[#1B251E] border border-[#334238]">
                <div className="text-xs text-[#A6B5AA]">إجمالي الحصص المسجلة فعليًا</div>
                <div className="text-3xl font-black text-white tabular-nums mt-1">
                  {state.sportsAttendance.filter((a) => a.status === 'present').length} حصة
                </div>
              </div>
              <div className="p-5 rounded-3xl bg-[#1B251E] border border-[#334238]">
                <div className="text-xs text-[#A6B5AA]">العضويات القريبة من الانتهاء (≤ 15 يومًا)</div>
                <div className="text-3xl font-black text-amber-400 tabular-nums mt-1">
                  {expiringMembershipsReport.length} عضويات
                </div>
              </div>
            </div>

            {/* Section 21: Expiring Memberships <= 15 Days Table */}
            <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
              <h2 className="text-lg font-black text-white">
                تقرير العضويات القريبة من الانتهاء (15 يومًا أو أقل — يشمل الجيم والألعاب القتالية)
              </h2>
              <div className="overflow-x-auto rounded-2xl border border-[#334238]">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#18261C] text-[#A6B5AA] border-b border-[#334238]">
                    <tr>
                      <th className="py-3 px-4">رقم العضوية</th>
                      <th className="py-3 px-4">اسم صاحب الحساب</th>
                      <th className="py-3 px-4">اسم المستفيد</th>
                      <th className="py-3 px-4">نوع العضوية</th>
                      <th className="py-3 px-4">رقم الجوال</th>
                      <th className="py-3 px-4">تاريخ الانتهاء</th>
                      <th className="py-3 px-4">الأيام المتبقية</th>
                      <th className="py-3 px-4">تواصل واتساب وعرض التفاصيل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#334238] bg-[#202A23]">
                    {expiringMembershipsReport.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => openCustomerDossier(item.accountOwnerUid, item.id)}
                            className="px-2.5 py-1 rounded-xl bg-[#18261C] border border-[#39A751]/60 font-black tabular-nums text-[#39A751] hover:bg-[#39A751] hover:text-[#0A0D0B] transition-colors"
                          >
                            {item.membershipNumber}
                          </button>
                        </td>
                        <td className="py-3 px-4 font-bold text-white">{item.accountOwnerName}</td>
                        <td className="py-3 px-4 font-bold text-white">{item.beneficiaryName}</td>
                        <td className="py-3 px-4 text-[#39A751] font-bold">{item.categoryLabel}</td>
                        <td dir="ltr" className="py-3 px-4 tabular-nums text-right text-white">
                          {item.phone}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-white">{item.endDate}</td>
                        <td className="py-3 px-4 tabular-nums font-black text-amber-400">
                          {item.remainingDays} يوم
                        </td>
                        <td className="py-3 px-4 flex items-center gap-2">
                          <a
                            href={`https://wa.me/${item.phone.replace('+', '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-[#39A751] text-[#0A0D0B] font-extrabold flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>واتساب</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => openCustomerDossier(item.accountOwnerUid, item.id)}
                            className="px-3 py-1.5 rounded-xl bg-[#18261C] hover:bg-[#39A751] hover:text-[#0A0D0B] text-white font-bold"
                          >
                            عرض التفاصيل
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 10, 11, 12, 13: NOTIFICATIONS, RBAC, AUDIT LOGS, SETTINGS
           ========================================================= */}
        {mainTab === 'notifications' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
            <h2 className="text-lg font-black text-white">سجل الإشعارات المرسلة للعملاء</h2>
            <div className="space-y-3">
              {state.notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-bold text-[#39A751]">{n.title}</div>
                    <div className="text-xs text-white mt-0.5">{n.message}</div>
                  </div>
                  <span className="text-[11px] text-[#A6B5AA] tabular-nums">
                    {n.createdAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {mainTab === 'staff_rbac' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-5">
            <div>
              <h2 className="text-lg font-black text-white">
                الموظفون ونظام الصلاحيات والأدوار (RBAC)
              </h2>
              <p className="text-xs text-[#A6B5AA]">
                يُمنع إنشاء حساب موظف من التسجيل العام. كل موظف يرتبط بدور وصلاحيات محددة وله وضع عرض افتراضي خاص به.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {state.staffProfiles.map((st) => (
                <div
                  key={st.id}
                  className="p-5 rounded-2xl bg-[#202A23] border border-[#334238] space-y-3"
                >
                  <div className="text-xs font-bold text-[#39A751]">{st.roleTitleAr}</div>
                  <div className="text-base font-black text-white">{st.fullName}</div>
                  <div className="text-xs text-[#A6B5AA] tabular-nums">{st.email}</div>
                  <div className="text-xs text-white">
                    الوضع الافتراضي المثبت للعرض:{' '}
                    <strong className="text-[#39A751]">
                      {(staffDefaultViewPrefs[st.id] || 'table') === 'cards'
                        ? 'عرض البطاقات'
                        : 'عرض الجدول'}
                    </strong>
                  </div>
                  <div className="pt-2 border-t border-[#334238] text-[11px] text-[#A6B5AA]">
                    الصلاحيات الممنوحة ({ROLE_PERMISSIONS_MAP[st.roleCode].length}):{' '}
                    {ROLE_PERMISSIONS_MAP[st.roleCode].join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mainTab === 'audit_logs' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
            <h2 className="text-lg font-black text-white">
              سجل العمليات والتدقيق الأمني (Audit Logs)
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-[#334238]">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#18261C] text-[#A6B5AA] border-b border-[#334238]">
                  <tr>
                    <th className="py-3 px-4">التاريخ والوقت</th>
                    <th className="py-3 px-4">المنفذ</th>
                    <th className="py-3 px-4">العملية</th>
                    <th className="py-3 px-4">التفاصيل والقيم الموثقة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#334238] bg-[#202A23]">
                  {state.auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4 tabular-nums text-[#A6B5AA]">
                        {log.createdAt.slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="py-3 px-4 font-bold text-white">{log.actorName}</td>
                      <td className="py-3 px-4 font-mono text-[#39A751]">{log.action}</td>
                      <td className="py-3 px-4 text-white">{log.summaryAr}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mainTab === 'settings' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
            <h2 className="text-lg font-black text-white">إعدادات النظام والأمان</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                <div className="text-[#A6B5AA]">النطاق الزمني المعتمد</div>
                <div className="text-base font-black text-white mt-1 tabular-nums">
                  Asia/Riyadh (UTC+03:00)
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                <div className="text-[#A6B5AA]">الحد الأقصى الافتراضي لعمر الألعاب القتالية</div>
                <div className="text-base font-black text-[#39A751] mt-1 tabular-nums">
                  {state.cmsContent.maxMartialArtsAgeDefault} سنة
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                <div className="text-[#A6B5AA]">سياسة OTP وتأكيد البريد</div>
                <div className="text-base font-black text-white mt-1">
                  6 أرقام · 5 دقائق · 5 محاولات · إعادة إرسال بعد 60 ثانية
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* =========================================================
          MODAL 1: STAFF MANUAL CUSTOMER CREATION (Section 7)
         ========================================================= */}
      {showStaffAddCustomerModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="إضافة عميل جديد"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#1B251E] border border-[#334238] p-6 space-y-4">
            <h3 className="text-lg font-black text-white">
              إضافة عميل جديد
            </h3>
            <p className="text-xs text-[#A6B5AA]">
              يتم تسجيل بيانات العميل الكاملة وإرسال رمز التحقق OTP للبريد الإلكتروني ليتمكن العميل من تفعيل حسابه وتسجيل الدخول.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setStaffCustErr(null);
                const res = await handleStaffCreateCustomer({
                  fullName: staffCustName,
                  nationalId: staffCustNationalId,
                  email: staffCustEmail,
                  phoneLocalOrE164: staffCustPhone,
                  calendarType: staffCustCal,
                  birthDateOriginal: staffCustDob,
                });
                if (!res.ok) {
                  setStaffCustErr(res.error || 'تعذر إضافة العميل');
                  return;
                }
                setShowStaffAddCustomerModal(false);
                setStaffCustName('');
                setStaffCustNationalId('');
                setStaffCustEmail('');
                setStaffCustPhone('');
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-[#A6B5AA] mb-1">
                  اسم العميل الكامل
                </label>
                <input
                  type="text"
                  required
                  value={staffCustName}
                  onChange={(e) => setStaffCustName(e.target.value)}
                  placeholder="مثال: طارق بن سعد الغامدي"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-sm"
                />
              </div>

              <SaudiNationalIdInput
                id="staff-cust-nid"
                value={staffCustNationalId}
                onChange={setStaffCustNationalId}
              />

              <div>
                <label className="block text-xs font-bold text-[#A6B5AA] mb-1">
                  البريد الإلكتروني للعميل (سيُرسل إليه OTP ورابط إعداد كلمة المرور)
                </label>
                <input
                  dir="ltr"
                  type="email"
                  required
                  value={staffCustEmail}
                  onChange={(e) => setStaffCustEmail(e.target.value)}
                  placeholder="customer@example.sa"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-sm text-left"
                />
              </div>

              <SaudiPhoneInput
                id="staff-cust-phone"
                value={staffCustPhone}
                onChange={(local) => setStaffCustPhone(local)}
              />

              <BirthDateInput
                calendarType={staffCustCal}
                value={staffCustDob}
                onChange={(cal, formatted) => {
                  setStaffCustCal(cal);
                  setStaffCustDob(formatted);
                }}
              />

              {staffCustErr && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-300">
                  {staffCustErr}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStaffAddCustomerModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#202A23] text-xs font-bold text-[#A6B5AA]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#39A751] text-[#0A0D0B] text-xs font-extrabold"
                >
                  إضافة العميل وإرسال رمز التفعيل OTP
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 2: CUSTOMER 360 PAGE & SUBSCRIPTIONS DOSSIER
          (صفحة تفاصيل العميل وملف الاشتراكات — تصميم مرتب دون بيانات مكررة وشريط تمرير داخلي محتوى بالكامل)
         ========================================================= */}
      {selectedCustomerProfile && (() => {
        const liveCustomer =
          state.customerProfiles.find((c) => c.uid === selectedCustomerProfile.uid) ||
          selectedCustomerProfile;
        const customerPendingRequests = state.subscriptionRequests.filter(
          (r) =>
            (r.requesterUid === liveCustomer.uid || r.beneficiaryId === liveCustomer.uid) &&
            r.requestStatus === 'pending_review'
        );

        return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="صفحة العميل الشاملة وملف الاشتراكات"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5"
        >
          {/* Outer frame with overflow-hidden so scrollbar never exits rounded borders */}
          <div className="w-full max-w-4xl rounded-3xl bg-[#1B251E] border border-[#39A751]/60 overflow-hidden flex flex-col max-h-[90vh] shadow-2xl">
            {/* Sticky Header */}
            <div className="shrink-0 px-6 py-4 bg-[#18261C] border-b border-[#334238] flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-2.5 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-3.5 py-1.5 rounded-xl bg-[#0A0D0B] border border-[#39A751] text-xs font-black text-[#39A751] tabular-nums">
                    رقم العضوية الموحد: {liveCustomer.membershipNumber || 'LG-1001'}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-white">
                    {liveCustomer.fullName}
                  </h3>
                  {liveCustomer.isArchived && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 text-amber-300 text-xs font-bold">
                      عميل مؤرشف
                    </span>
                  )}
                </div>

                {/* Ordered Customer Data: رقم الجوال (label above, phone + icon below) & رقم الإقامة (label above, ID + icon below) */}
                <div className="flex flex-wrap items-stretch gap-3 pt-0.5">
                  <div className="px-3.5 py-2 rounded-2xl bg-[#202A23] border border-[#334238] min-w-[165px]">
                    <div className="text-[11px] font-bold text-[#A6B5AA] mb-1">رقم الجوال</div>
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-white tabular-nums">
                      <span className="w-6 h-6 rounded-lg bg-[#18261C] border border-[#39A751]/40 flex items-center justify-center text-[#39A751] shrink-0">
                        <Smartphone className="w-3.5 h-3.5" />
                      </span>
                      <span dir="ltr">{liveCustomer.phone}</span>
                    </div>
                  </div>

                  <div className="px-3.5 py-2 rounded-2xl bg-[#202A23] border border-[#334238] min-w-[165px]">
                    <div className="text-[11px] font-bold text-[#A6B5AA] mb-1">رقم الإقامة</div>
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-white tabular-nums">
                      <span className="w-6 h-6 rounded-lg bg-[#18261C] border border-[#39A751]/40 flex items-center justify-center text-[#39A751] shrink-0">
                        <IdCard className="w-3.5 h-3.5" />
                      </span>
                      <span dir="ltr">{liveCustomer.nationalId}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setArchivingCustomerTarget({
                      customer: liveCustomer,
                      nextArchivedState: !liveCustomer.isArchived,
                    })
                  }
                  className="px-3.5 py-2 rounded-xl bg-[#202A23] hover:bg-amber-500/20 border border-[#334238] hover:border-amber-500/50 text-[#A6B5AA] hover:text-amber-300 text-xs font-extrabold flex items-center gap-1.5 transition-colors"
                >
                  {liveCustomer.isArchived ? (
                    <>
                      <ArchiveRestore className="w-4 h-4" />
                      <span>إلغاء الأرشفة</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-4 h-4" />
                      <span>أرشفة العميل</span>
                    </>
                  )}
                </button>
                <a
                  href={`https://wa.me/${liveCustomer.phone.replace('+', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-[#202A23] hover:bg-[#39A751] hover:text-[#0A0D0B] border border-[#39A751]/50 text-[#39A751] text-xs font-extrabold flex items-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>واتساب</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomerProfile(null);
                    setHighlightedMembershipId(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0A0D0B] hover:bg-[#334238] border border-[#334238] text-xs font-extrabold text-white transition-colors"
                >
                  إغلاق الصفحة
                </button>
              </div>
            </div>

            {/* Inner Scrollable Content — Scrollbar is cleanly inside the frame */}
            <div className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-5 lifegym-modal-scroll">
              {/* ==============================================================
                  STAFF ASSIGN SUBSCRIPTION TO CUSTOMER (إضافة اشتراك للعميل بدون تفعيل)
                 ============================================================== */}
              <div className="p-5 rounded-3xl bg-[#18261C] border border-[#39A751]/50 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                      <Plus className="w-4 h-4 text-[#39A751]" />
                      <span>إضافة اشتراك جديد للعميل (يُحفظ في صفحة العميل لحين تأكيد الدفع)</span>
                    </h4>
                    <p className="text-xs text-[#A6B5AA] mt-0.5">
                      اختر الباقة لإضافتها لملف العميل بدون تفعيل، ثم اضغط على «تأكيد الدفع وتفعيل الاشتراك» لتفعيله بنفس يوم الدفع أو من تاريخ محدد يختاره العميل.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
                  <div>
                    <label className="block text-[#A6B5AA] font-bold mb-1">نوع الاشتراك</label>
                    <LifeGymSelect
                      ariaLabel="نوع الاشتراك"
                      value={staffAssignCategory}
                      onChange={(val) => {
                        const cat = val as 'gym' | 'martial_arts';
                        setStaffAssignCategory(cat);
                        setStaffAssignPlanId(
                          cat === 'gym'
                            ? state.gymPlans[0]?.id || 'gym_plan_3m'
                            : state.sportsPlans[0]?.id || 'sport_plan_1m'
                        );
                      }}
                      options={[
                        { value: 'gym', label: 'عضوية الجيم واللياقة' },
                        { value: 'martial_arts', label: 'أكاديمية الألعاب القتالية' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="block text-[#A6B5AA] font-bold mb-1">اختر الباقة</label>
                    <LifeGymSelect
                      ariaLabel="اختر الباقة لإضافتها للعميل"
                      value={staffAssignPlanId}
                      onChange={setStaffAssignPlanId}
                      options={
                        staffAssignCategory === 'gym'
                          ? state.gymPlans.map((p) => ({
                              value: p.id,
                              label: `${p.name} — ${p.priceSar} ريال`,
                            }))
                          : state.sportsPlans.map((p) => ({
                              value: p.id,
                              label: `${p.name} — ${p.priceSar} ريال`,
                            }))
                      }
                    />
                  </div>

                  {staffAssignCategory === 'martial_arts' && (
                    <div>
                      <label className="block text-[#A6B5AA] font-bold mb-1">اللعبة القتالية</label>
                      <LifeGymSelect
                        ariaLabel="اللعبة القتالية"
                        value={staffAssignSportProgramId}
                        onChange={setStaffAssignSportProgramId}
                        options={state.sportsPrograms.map((sp) => ({
                          value: sp.id,
                          label: sp.nameAr,
                        }))}
                      />
                    </div>
                  )}

                  <div className={staffAssignCategory === 'martial_arts' ? 'sm:col-span-3' : ''}>
                    <button
                      type="button"
                      onClick={async () => {
                        await handleStaffAssignSubscription({
                          customerUid: liveCustomer.uid,
                          beneficiaryType: 'self',
                          planCategory: staffAssignCategory,
                          planId: staffAssignPlanId,
                          selectedSportProgramId:
                            staffAssignCategory === 'martial_arts'
                              ? staffAssignSportProgramId
                              : undefined,
                        });
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة الاشتراك لصفحة العميل (بدون تفعيل)</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* ==============================================================
                  PENDING SUBSCRIPTIONS AWAITING PAYMENT CONFIRMATION & ACTIVATION
                 ============================================================== */}
              {customerPendingRequests.length > 0 && (
                <div className="p-5 rounded-3xl bg-[#202A23] border-2 border-amber-500/50 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm sm:text-base font-black text-amber-300 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-amber-400" />
                      <span>اشتراكات مضافة بانتظار تأكيد الدفع والتفعيل ({customerPendingRequests.length})</span>
                    </h4>
                  </div>

                  <div className="space-y-3">
                    {customerPendingRequests.map((pendingReq) => {
                      const matchedPlan =
                        state.gymPlans.find((p) => p.id === pendingReq.planId) ||
                        state.sportsPlans.find((p) => p.id === pendingReq.planId);
                      const selectedStartDate =
                        pendingActivationDates[pendingReq.id] || todayISO;

                      return (
                        <div
                          key={pendingReq.id}
                          className="p-4 rounded-2xl bg-[#18261C] border border-[#334238] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-lg bg-amber-950/70 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                                بدون تفعيل — بانتظار تأكيد الدفع
                              </span>
                              <span className="text-xs font-bold text-[#39A751] tabular-nums">
                                {pendingReq.requestNumber}
                              </span>
                            </div>
                            <div className="text-base font-black text-white">
                              {pendingReq.planName}
                              {pendingReq.selectedSportName
                                ? ` (${pendingReq.selectedSportName})`
                                : ''}{' '}
                              — المستفيد: {pendingReq.beneficiaryName}
                            </div>
                            <div className="pt-1">
                              <SubscriptionPriceBadge
                                currentPrice={pendingReq.amountSar}
                                previousPrice={matchedPlan?.previousPriceSar}
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-end gap-3 w-full lg:w-auto justify-end pt-3 lg:pt-0 border-t lg:border-t-0 border-[#334238]">
                            <div>
                              <label className="block text-[11px] font-bold text-[#A6B5AA] mb-1">
                                تاريخ التفعيل (يوم الدفع أو تاريخ محدد يختاره العميل):
                              </label>
                              <input
                                type="date"
                                aria-label="تاريخ بداية وتفعيل الاشتراك"
                                value={selectedStartDate}
                                onChange={(e) =>
                                  setPendingActivationDates({
                                    ...pendingActivationDates,
                                    [pendingReq.id]: e.target.value,
                                  })
                                }
                                className="px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-xs font-bold tabular-nums"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={async () => {
                                await handleReviewRequest({
                                  requestId: pendingReq.id,
                                  decision: 'approve_and_activate',
                                  activationStartDateISO: selectedStartDate || todayISO,
                                });
                              }}
                              className="px-4 py-2.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>تأكيد الدفع وتفعيل الاشتراك</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ==============================================================
                  SUBSCRIPTIONS FILE (ملف الاشتراكات — الباقة والسعر، الشريط الموحد، وسجل التمديد والتجديد)
                 ============================================================== */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-base font-black text-white flex flex-wrap items-center gap-1.5">
                    <span>ملف الاشتراكات والباقات المفعلة</span>
                    <span dir="ltr" className="inline-block text-[#39A751] tabular-nums">
                      ({liveCustomer.membershipNumber || 'LG-1001'})
                    </span>
                  </h4>
                </div>

                {/* 1. Customer's Gym Memberships */}
                {state.gymMemberships
                  .filter(
                    (m) =>
                      m.customerUid === liveCustomer.uid ||
                      m.beneficiaryId === liveCustomer.uid
                  )
                  .map((mem) => {
                    const metrics = calculateMembershipDayMetrics(
                      mem.startDate,
                      mem.endDate,
                      todayISO
                    );
                    const isExpired =
                      mem.status === 'expired' || metrics.isExpiredByDate;
                    const memOps = state.membershipOperations.filter(
                      (op) => op.membershipId === mem.id
                    );
                    const isHighlighted = highlightedMembershipId === mem.id;
                    const paidPrice = mem.pricePaidSar ?? mem.planSnapshot.priceSar;

                    return (
                      <div
                        key={mem.id}
                        className={`p-5 rounded-3xl space-y-4 border ${
                          isHighlighted
                            ? 'bg-[#18261C] border-2 border-[#39A751]'
                            : 'bg-[#202A23] border-[#334238]'
                        }`}
                      >
                        {/* Package & Price & Status Header */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#334238]">
                          <div>
                            <div className="text-xs font-extrabold text-[#39A751]">
                              اشتراك جيم — الباقة المشترك عليها:
                            </div>
                            <h5 className="text-lg font-black text-white mt-0.5">
                              {mem.planName} ({mem.planSnapshot.durationMonths} أشهر)
                            </h5>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <SubscriptionPriceBadge
                              currentPrice={paidPrice}
                              previousPrice={mem.planSnapshot.previousPriceSar}
                              variant="box"
                            />

                            {mem.lastActionBadge && (
                              <span className="px-3 py-1.5 rounded-xl bg-[#39A751] text-[#0A0D0B] text-xs font-black">
                                {mem.lastActionBadge}
                              </span>
                            )}

                            <span
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                                isExpired
                                  ? 'bg-amber-950/60 border-amber-500/50 text-amber-300'
                                  : 'bg-[#0A0D0B] border-[#334238] text-[#39A751]'
                              }`}
                            >
                              الحالة:{' '}
                              {isExpired
                                ? 'منتهي'
                                : mem.status === 'active'
                                ? 'ساري'
                                : mem.status === 'paused'
                                ? 'موقوف مؤقتًا'
                                : 'مجمد'}
                            </span>
                          </div>
                        </div>

                        {/* Single Unified Duration & Dates Bar (لا تكرار للبيانات خارج الشريط) */}
                        <UnifiedSubscriptionTimelineBar
                          startDate={mem.startDate}
                          endDate={mem.endDate}
                          totalDays={metrics.totalDays}
                          usedDays={metrics.usedDays}
                          remainingDays={metrics.remainingDays}
                          completionPercentage={metrics.completionPercentage}
                          durationMonthsLabel={`${mem.planSnapshot.durationMonths} أشهر`}
                        />

                        {/* 4 Separate Action Buttons Full-Width Ordered: تمديد - تجديد - إيقاف - تجميد (بدون شرح جانبي) */}
                        <div className="p-3 rounded-2xl bg-[#0A0D0B] border border-[#334238]">
                          {renderFourOrderedMembershipButtons('gym', mem, false, true)}
                        </div>

                        {/* Extension / Renewal History with Package Name, Price, Status Badge, and From-To Dates */}
                        <div className="p-4 rounded-2xl bg-[#0A0D0B] border border-[#334238] space-y-2.5">
                          <div className="text-xs font-extrabold text-[#39A751]">
                            سجل التمديد والتجديد والباقات:
                          </div>
                          {memOps.length === 0 ? (
                            <div className="text-xs text-[#A6B5AA]">
                              لا توجد عمليات تمديد أو تجديد إضافية مسجلة على هذا الاشتراك بعد.
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {memOps.map((op) => {
                                const badgeText =
                                  op.operationStatusLabel ||
                                  (op.operationType === 'extend'
                                    ? 'تم التمديد'
                                    : op.operationType === 'renew'
                                    ? 'تم التجديد'
                                    : op.operationType === 'pause'
                                    ? 'تم الإيقاف'
                                    : 'تم التجميد');
                                const cleanStaffName = op.performedByStaffName.split(' — ')[0].trim();
                                return (
                                  <div
                                    key={op.id}
                                    className="p-3.5 rounded-xl bg-[#18261C] border border-[#334238] flex flex-wrap items-center justify-between gap-3 text-xs"
                                  >
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="px-2.5 py-0.5 rounded-lg bg-[#39A751] text-[#0A0D0B] font-black">
                                          {badgeText}
                                        </span>
                                        {op.planName && (
                                          <span className="font-black text-white">
                                            الباقة: {op.planName}
                                            {op.monthsAffected ? ` (${op.monthsAffected} أشهر)` : ''}
                                          </span>
                                        )}
                                        {op.planPriceSar !== undefined && (
                                          <span className="px-2.5 py-0.5 rounded-lg bg-[#0A0D0B] border border-[#39A751]/60 text-[#39A751] font-black tabular-nums">
                                            السعر وقت العملية: {op.planPriceSar} ريال
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-[#A6B5AA]">
                                        {op.reason} · بواسطة: {cleanStaffName}
                                      </div>
                                    </div>

                                    <div className="px-3 py-1.5 rounded-xl bg-[#0A0D0B] border border-[#39A751]/50 text-xs font-black tabular-nums text-white">
                                      من تاريخ{' '}
                                      <span className="text-[#39A751]">{op.beforeState.endDate}</span>{' '}
                                      إلى تاريخ{' '}
                                      <span className="text-[#39A751]">{op.afterState.endDate}</span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                {/* 2. Customer's & Children's Martial Arts Memberships */}
                {state.sportsMemberships
                  .filter(
                    (m) =>
                      m.accountOwnerUid === liveCustomer.uid ||
                      m.beneficiaryId === liveCustomer.uid
                  )
                  .map((spMem) => {
                    const metrics = calculateMembershipDayMetrics(
                      spMem.startDate,
                      spMem.endDate,
                      todayISO
                    );
                    const isExpired =
                      spMem.status === 'expired' || metrics.isExpiredByDate;
                    const memOps = state.membershipOperations.filter(
                      (op) => op.membershipId === spMem.id
                    );
                    const isHighlighted = highlightedMembershipId === spMem.id;
                    const paidPrice = spMem.pricePaidSar ?? spMem.planSnapshot.priceSar;

                    return (
                      <div
                        key={spMem.id}
                        className={`p-5 rounded-3xl space-y-4 border ${
                          isHighlighted
                            ? 'bg-[#18261C] border-2 border-[#39A751]'
                            : 'bg-[#202A23] border-[#334238]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#334238]">
                          <div>
                            <div className="text-xs font-extrabold text-[#39A751]">
                              ألعاب قتالية ({spMem.selectedSportName}) — المستفيد: {spMem.beneficiaryName}
                            </div>
                            <h5 className="text-lg font-black text-white mt-0.5">
                              الباقة: {spMem.planName} ({spMem.planSnapshot.durationMonths} أشهر)
                            </h5>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <SubscriptionPriceBadge
                              currentPrice={paidPrice}
                              previousPrice={spMem.planSnapshot.previousPriceSar}
                              variant="box"
                            />
                            {spMem.lastActionBadge && (
                              <span className="px-3 py-1.5 rounded-xl bg-[#39A751] text-[#0A0D0B] text-xs font-black">
                                {spMem.lastActionBadge}
                              </span>
                            )}
                            <span className="px-3 py-1.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-xs font-black text-[#39A751] tabular-nums">
                              الحصص المتبقية: {spMem.sessionsRemaining} / {spMem.totalSessionsAllocated}
                            </span>
                          </div>
                        </div>

                        {/* Single Unified Duration Bar */}
                        <UnifiedSubscriptionTimelineBar
                          startDate={spMem.startDate}
                          endDate={spMem.endDate}
                          totalDays={metrics.totalDays}
                          usedDays={metrics.usedDays}
                          remainingDays={metrics.remainingDays}
                          completionPercentage={metrics.completionPercentage}
                          durationMonthsLabel={`${spMem.planSnapshot.durationMonths} أشهر`}
                        />

                        {/* 4 Separate Action Buttons Full-Width Ordered: تمديد - تجديد - إيقاف - تجميد (بدون شرح جانبي) */}
                        <div className="p-3 rounded-2xl bg-[#0A0D0B] border border-[#334238]">
                          {renderFourOrderedMembershipButtons('martial_arts', spMem, false, true)}
                        </div>

                        {/* Extension / Renewal History */}
                        {memOps.length > 0 && (
                          <div className="p-4 rounded-2xl bg-[#0A0D0B] border border-[#334238] space-y-2">
                            <div className="text-xs font-extrabold text-[#39A751]">
                              سجل التمديد والتجديد والباقات:
                            </div>
                            {memOps.map((op) => {
                              const badgeText =
                                op.operationStatusLabel ||
                                (op.operationType === 'extend'
                                  ? 'تم التمديد'
                                  : op.operationType === 'renew'
                                  ? 'تم التجديد'
                                  : 'إجراء');
                              const cleanStaffName = op.performedByStaffName.split(' — ')[0].trim();
                              return (
                                <div
                                  key={op.id}
                                  className="p-3 rounded-xl bg-[#18261C] border border-[#334238] flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="px-2.5 py-0.5 rounded-lg bg-[#39A751] text-[#0A0D0B] font-black">
                                        {badgeText}
                                      </span>
                                      {op.planName && (
                                        <span className="font-black text-white">
                                          الباقة: {op.planName}
                                        </span>
                                      )}
                                      {op.planPriceSar !== undefined && (
                                        <span className="px-2.5 py-0.5 rounded-lg bg-[#0A0D0B] border border-[#39A751]/50 text-[#39A751] font-black tabular-nums">
                                          السعر: {op.planPriceSar} ريال
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-[#A6B5AA]">
                                      {op.reason} · بواسطة: {cleanStaffName}
                                    </div>
                                  </div>
                                  <div className="px-3 py-1 rounded-xl bg-[#0A0D0B] border border-[#39A751]/50 font-black tabular-nums text-white">
                                    من تاريخ <span className="text-[#39A751]">{op.beforeState.endDate}</span>{' '}
                                    إلى تاريخ <span className="text-[#39A751]">{op.afterState.endDate}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* =========================================================
          MODAL 3: EXTEND (MONTHLY BY PACKAGE) / RENEW (MONTHLY BY PACKAGE) / PAUSE / FREEZE
         ========================================================= */}
      {opModalTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="إدارة حالة العضوية"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#1B251E] border border-[#39A751]/60 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#334238]">
              <div>
                <div className="text-xs font-extrabold text-[#39A751] tabular-nums">
                  رقم العضوية الموحد: {opModalTarget.membershipNumber}
                </div>
                <h3 className="text-lg font-black text-white mt-0.5">
                  تنفيذ إجراء على اشتراك ({opModalTarget.beneficiaryName})
                </h3>
              </div>
              <span
                className={`px-3 py-1 rounded-xl text-xs font-extrabold ${
                  opModalTarget.isExpired
                    ? 'bg-amber-950/70 text-amber-300 border border-amber-500/40'
                    : 'bg-[#18261C] text-[#39A751] border border-[#39A751]/50'
                }`}
              >
                {opModalTarget.isExpired ? 'الاشتراك منتهي حاليًا' : 'الاشتراك ساري حاليًا'}
              </span>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#A6B5AA] mb-1">
                  نوع العملية
                </label>
                <LifeGymSelect
                  ariaLabel="نوع العملية"
                  value={opType}
                  onChange={(val) => setOpType(val as any)}
                  options={[
                    {
                      value: 'extend',
                      label: 'تمديد الاشتراك',
                    },
                    {
                      value: 'renew',
                      label: 'تجديد الاشتراك',
                    },
                    { value: 'pause', label: 'إيقاف مؤقت للعضوية' },
                    { value: 'freeze', label: 'تجميد العضوية' },
                    { value: 'resume', label: 'استئناف الاشتراك الموقوف' },
                    { value: 'unfreeze', label: 'فك التجميد' },
                  ]}
                />
              </div>

              {/* Monthly Package Selection for Extend or Renew */}
              {(opType === 'extend' || opType === 'renew') && (() => {
                const plansList =
                  opModalTarget.category === 'gym'
                    ? state.gymPlans.filter((p) => p.isPublished !== false)
                    : state.sportsPlans.filter((p) => p.isPublished !== false);
                const chosenPlan =
                  plansList.find((p) => p.id === opSelectedPlanId) || plansList[0];

                return (
                  <div className="space-y-3">
                    {/* Rule Guidance Alert */}
                    {opType === 'extend' && opModalTarget.isExpired && (
                      <div className="p-3 rounded-2xl bg-amber-950/60 border border-amber-500/50 text-amber-200 flex items-center justify-between gap-2">
                        <span>
                          هذا الاشتراك منتهي حاليًا؛ يُستخدم (التجديد) للاشتراك المنتهي بينما يُستخدم (التمديد) للاشتراك الساري.
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpType('renew')}
                          className="px-3 py-1.5 rounded-xl bg-amber-400 text-[#0A0D0B] font-black whitespace-nowrap"
                        >
                          التحويل إلى تجديد
                        </button>
                      </div>
                    )}

                    {opType === 'renew' && !opModalTarget.isExpired && (
                      <div className="p-3 rounded-2xl bg-amber-950/60 border border-amber-500/50 text-amber-200 flex items-center justify-between gap-2">
                        <span>
                          هذا الاشتراك ما زال ساريًا؛ يُستخدم (التمديد) للاشتراك الساري بينما يُستخدم (التجديد) عند انتهاء الاشتراك.
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpType('extend')}
                          className="px-3 py-1.5 rounded-xl bg-[#39A751] text-[#0A0D0B] font-black whitespace-nowrap"
                        >
                          التحويل إلى تمديد
                        </button>
                      </div>
                    )}

                    <div>
                      <label className="block font-bold text-[#A6B5AA] mb-1">
                        اختر الباقة المتاحة ({opType === 'extend' ? 'للتمديد بالشهر' : 'للتجديد بالشهر'}) بالسعر المعتمد حاليًا
                      </label>
                      <LifeGymSelect
                        ariaLabel="اختيار الباقة للتمديد أو التجديد"
                        value={chosenPlan?.id || ''}
                        onChange={(planId) => {
                          setOpSelectedPlanId(planId);
                          const found = plansList.find((p) => p.id === planId);
                          if (found) setOpMonths(found.durationMonths);
                        }}
                        options={plansList.map((p) => ({
                          value: p.id,
                          label: `${p.name} — المدة: ${p.durationMonths} أشهر — السعر: ${p.priceSar} ريال`,
                        }))}
                      />
                    </div>

                    {chosenPlan && (
                      <div className="p-3.5 rounded-2xl bg-[#18261C] border border-[#39A751]/50 grid grid-cols-3 gap-2 text-center">
                        <div>
                          <div className="text-[11px] text-[#A6B5AA]">الباقة المختارة</div>
                          <div className="font-black text-white mt-0.5">{chosenPlan.name}</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#A6B5AA]">المدة بالشهر</div>
                          <div className="font-black text-[#39A751] tabular-nums mt-0.5">
                            {chosenPlan.durationMonths} أشهر
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#A6B5AA] mb-1">السعر المعتمد</div>
                          <SubscriptionPriceBadge
                            currentPrice={chosenPlan.priceSar}
                            previousPrice={chosenPlan.previousPriceSar}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {opType === 'pause' && (
                <div>
                  <label className="block font-bold text-[#A6B5AA] mb-1.5">عدد أيام الإيقاف المؤقت</label>
                  <LifeGymNumberStepper
                    ariaLabel="عدد أيام الإيقاف المؤقت"
                    value={opDays}
                    min={1}
                    max={180}
                    step={1}
                    onChange={setOpDays}
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-[#A6B5AA] mb-1">
                  ملاحظات العملية (تظهر في سجل تفاصيل العميل)
                </label>
                <input
                  type="text"
                  value={opReason}
                  onChange={(e) => setOpReason(e.target.value)}
                  placeholder={
                    opType === 'extend'
                      ? 'مثال: تمديد اشتراك ساري بالشهر حسب الباقة المختارة'
                      : opType === 'renew'
                      ? 'مثال: تجديد اشتراك منتهي بالشهر حسب الباقة المختارة'
                      : 'مثال: إيقاف مؤقت بناءً على طلب المشترك'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpModalTarget(null)}
                  className="px-4 py-2 rounded-xl bg-[#202A23] text-[#A6B5AA] font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await handleMembershipOperation({
                      membershipCategory: opModalTarget.category,
                      membershipId: opModalTarget.membershipId,
                      operationType: opType,
                      days: opDays,
                      months: opType === 'extend' || opType === 'renew' ? opMonths : undefined,
                      selectedPlanId:
                        opType === 'extend' || opType === 'renew' ? opSelectedPlanId : undefined,
                      reason:
                        opReason.trim() ||
                        (opType === 'extend'
                          ? `تمديد اشتراك ساري لمدة ${opMonths} أشهر`
                          : opType === 'renew'
                          ? `تجديد اشتراك منتهي لمدة ${opMonths} أشهر`
                          : opType === 'pause'
                          ? 'إيقاف مؤقت للعضوية'
                          : 'إجراء إداري معتمد'),
                    });
                    if (res.ok) setOpModalTarget(null);
                  }}
                  className="px-5 py-2 rounded-xl bg-[#39A751] text-[#0A0D0B] font-extrabold"
                >
                  تنفيذ وحفظ في ملف العميل
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 4: REVERSE ATTENDANCE MODAL (Section 16)
         ========================================================= */}
      {reversingAttendanceId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="عكس حضور مسجل بالخطأ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#1B251E] border border-[#334238] p-6 space-y-4">
            <h3 className="text-lg font-black text-white">عكس حضور حصة مسجل بالخطأ</h3>
            <p className="text-xs text-[#A6B5AA]">
              سيتم إعادة الحصة المخصومة (+1) إلى رصيد المستفيد وتوثيق العملية في سجل التدقيق.
            </p>
            <input
              type="text"
              value={reversalReason}
              onChange={(e) => setReversalReason(e.target.value)}
              placeholder="اكتب سبب عكس الحضور (إلزامي)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReversingAttendanceId(null)}
                className="px-4 py-2 rounded-xl bg-[#202A23] text-xs font-bold text-[#A6B5AA]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await handleReverseAttendance({
                    attendanceId: reversingAttendanceId,
                    reason: reversalReason,
                  });
                  if (res.ok) setReversingAttendanceId(null);
                }}
                className="px-5 py-2 rounded-xl bg-amber-500 text-[#0A0D0B] text-xs font-extrabold"
              >
                تأكيد عكس الحضور وإعادة الحصة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 5: REJECT SUBSCRIPTION REQUEST WITH REASON
         ========================================================= */}
      {rejectingRequestId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="رفض طلب الاشتراك مع ذكر السبب"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#1B251E] border border-[#334238] p-6 space-y-4">
            <h3 className="text-lg font-black text-white">رفض طلب الاشتراك</h3>
            <input
              type="text"
              value={rejectionReasonText}
              onChange={(e) => setRejectionReasonText(e.target.value)}
              placeholder="اكتب سبب الرفض (مثال: عدم تطابق حوالة الدفع)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingRequestId(null)}
                className="px-4 py-2 rounded-xl bg-[#202A23] text-xs font-bold text-[#A6B5AA]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await handleReviewRequest({
                    requestId: rejectingRequestId,
                    decision: 'reject',
                    rejectionReason: rejectionReasonText,
                  });
                  if (res.ok) setRejectingRequestId(null);
                }}
                className="px-5 py-2 rounded-xl bg-red-500 text-white text-xs font-extrabold"
              >
                تأكيد الرفض
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 6: SUBSCRIPTION REQUEST FULL DETAILS MODAL (تفاصيل طلب الاشتراك الكاملة)
         ========================================================= */}
      {selectedRequestIdForDetails && (() => {
        const reqDetail = state.subscriptionRequests.find(
          (r) => r.id === selectedRequestIdForDetails
        );
        if (!reqDetail) return null;
        const requesterProfile = state.customerProfiles.find(
          (c) => c.uid === reqDetail.requesterUid
        );

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تفاصيل طلب الاشتراك"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-xl rounded-3xl bg-[#1B251E] border border-[#39A751]/60 overflow-hidden shadow-2xl">
              {/* Header */}
              <div className="px-6 py-4 bg-[#18261C] border-b border-[#334238] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-xl bg-[#0A0D0B] border border-[#39A751] text-xs font-black text-[#39A751] tabular-nums">
                      {reqDetail.requestNumber}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border ${
                        reqDetail.paymentStatus === 'verified'
                          ? 'bg-[#202A23] border-[#39A751]/50 text-[#39A751]'
                          : reqDetail.paymentStatus === 'rejected'
                          ? 'bg-red-950/60 border-red-500/40 text-red-300'
                          : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                      }`}
                    >
                      {reqDetail.paymentStatus === 'verified'
                        ? 'دفع مؤكد'
                        : reqDetail.paymentStatus === 'rejected'
                        ? 'دفع مرفوض'
                        : 'بانتظار مطابقة الدفع'}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-white mt-2">
                    تفاصيل طلب الاشتراك — {reqDetail.beneficiaryName}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedRequestIdForDetails(null)}
                  className="px-3.5 py-2 rounded-xl bg-[#0A0D0B] hover:bg-[#334238] border border-[#334238] text-xs font-extrabold text-white transition-colors"
                >
                  إغلاق
                </button>
              </div>

              {/* Body Details */}
              <div className="p-6 space-y-4 text-xs">
                {/* Beneficiary & Requester Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-[#202A23] border border-[#334238]">
                    <div className="text-[11px] font-bold text-[#A6B5AA] mb-1">اسم المستفيد</div>
                    <div className="text-sm font-black text-white">{reqDetail.beneficiaryName}</div>
                    <div className="text-[11px] text-[#39A751] font-bold mt-0.5">
                      {reqDetail.beneficiaryType === 'self'
                        ? 'صاحب الحساب الأساسي'
                        : 'طفل / تابع مضاف بالحساب'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#202A23] border border-[#334238]">
                    <div className="text-[11px] font-bold text-[#A6B5AA] mb-1">مقدم الطلب</div>
                    <div className="text-sm font-black text-white">{reqDetail.requesterName}</div>
                    <div className="text-[11px] text-[#A6B5AA] tabular-nums mt-0.5">
                      تاريخ الطلب: {reqDetail.createdAt.slice(0, 10)}
                    </div>
                  </div>
                </div>

                {/* Phone & National ID if requester profile exists */}
                {requesterProfile && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-2xl bg-[#202A23] border border-[#334238]">
                      <div className="text-[11px] font-bold text-[#A6B5AA] mb-1">رقم الجوال</div>
                      <div className="flex items-center gap-2 text-sm font-black text-white tabular-nums">
                        <span className="w-6 h-6 rounded-lg bg-[#18261C] border border-[#39A751]/40 flex items-center justify-center text-[#39A751] shrink-0">
                          <Smartphone className="w-3.5 h-3.5" />
                        </span>
                        <span dir="ltr">{requesterProfile.phone}</span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#202A23] border border-[#334238]">
                      <div className="text-[11px] font-bold text-[#A6B5AA] mb-1">رقم الإقامة / الهوية</div>
                      <div className="flex items-center gap-2 text-sm font-black text-white tabular-nums">
                        <span className="w-6 h-6 rounded-lg bg-[#18261C] border border-[#39A751]/40 flex items-center justify-center text-[#39A751] shrink-0">
                          <IdCard className="w-3.5 h-3.5" />
                        </span>
                        <span dir="ltr">{requesterProfile.nationalId}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Package, Sport, Payment Method & Reference */}
                <div className="p-4 rounded-2xl bg-[#18261C] border border-[#334238] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#334238]">
                    <span className="text-[#A6B5AA] font-bold">الباقة المطلوبة:</span>
                    <span className="text-sm font-black text-[#39A751]">{reqDetail.planName}</span>
                  </div>
                  {reqDetail.selectedSportName && (
                    <div className="flex items-center justify-between gap-2 pb-2 border-t-0 border-b border-[#334238]">
                      <span className="text-[#A6B5AA] font-bold">الرياضة المختارة:</span>
                      <span className="text-white font-extrabold">
                        {reqDetail.selectedSportName}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#334238] tabular-nums">
                    <span className="text-[#A6B5AA] font-bold">سعر الاشتراك (قبل وبعد الخصم):</span>
                    <SubscriptionPriceBadge
                      currentPrice={reqDetail.amountSar}
                      previousPrice={
                        (
                          state.gymPlans.find((p) => p.id === reqDetail.planId) ||
                          state.sportsPlans.find((p) => p.id === reqDetail.planId)
                        )?.previousPriceSar
                      }
                      variant="box"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#334238] tabular-nums">
                    <span className="text-[#A6B5AA] font-bold">المرجع / وسيلة الدفع:</span>
                    <span className="text-white font-black">
                      {reqDetail.paymentReference || reqDetail.paymentMethod}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#A6B5AA] font-bold">حالة الطلب:</span>
                    <span className="text-white font-extrabold">
                      {reqDetail.requestStatus === 'approved'
                        ? 'معتمد ومفعل'
                        : reqDetail.requestStatus === 'rejected'
                        ? `مرفوض (${reqDetail.rejectionReason || 'غير محدد'})`
                        : 'قيد المراجعة'}
                    </span>
                  </div>
                </div>

                {/* Modal Action Buttons */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const uid = reqDetail.requesterUid;
                      const memId = reqDetail.resultingMembershipId;
                      setSelectedRequestIdForDetails(null);
                      openCustomerDossier(uid, memId);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#202A23] hover:bg-[#334238] border border-[#334238] text-white font-extrabold flex items-center gap-1.5 transition-colors"
                  >
                    <Users className="w-4 h-4 text-[#39A751]" />
                    <span>فتح ملف العميل والاشتراكات</span>
                  </button>

                  {reqDetail.requestStatus === 'pending_review' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          handleReviewRequest({
                            requestId: reqDetail.id,
                            decision: 'approve_and_activate',
                          });
                          setSelectedRequestIdForDetails(null);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black transition-colors"
                      >
                        موافقة وتفعيل الاشتراك
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const id = reqDetail.id;
                          setSelectedRequestIdForDetails(null);
                          setRejectingRequestId(id);
                          setRejectionReasonText('');
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-500/30 font-bold transition-colors"
                      >
                        رفض الطلب
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* =========================================================
          MODAL 7: ARCHIVE CUSTOMER CONFIRMATION MODAL (تأكيد أرشفة العميل أو الإلغاء)
         ========================================================= */}
      {archivingCustomerTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد أرشفة العميل"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#1B251E] border border-[#39A751]/60 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-amber-400">
              <Archive className="w-5 h-5 shrink-0" />
              <h3 className="text-lg font-black text-white">
                {archivingCustomerTarget.nextArchivedState
                  ? 'تأكيد أرشفة العميل'
                  : 'تأكيد استعادة العميل من الأرشيف'}
              </h3>
            </div>
            <p className="text-xs text-[#A6B5AA] leading-relaxed">
              {archivingCustomerTarget.nextArchivedState
                ? `هل أنت متأكد من أرشفة ملف العميل (${archivingCustomerTarget.customer.fullName})؟ سينتقل العميل إلى تبويب «أرشيف العملاء» ويمكنك استعادته في أي وقت.`
                : `هل أنت متأكد من إلغاء أرشفة العميل (${archivingCustomerTarget.customer.fullName}) وإعادته إلى القائمة النشطة؟`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setArchivingCustomerTarget(null)}
                className="px-4 py-2 rounded-xl bg-[#202A23] hover:bg-[#334238] text-xs font-bold text-[#A6B5AA] hover:text-white"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await handleArchiveCustomer({
                    customerUid: archivingCustomerTarget.customer.uid,
                    archive: archivingCustomerTarget.nextArchivedState,
                  });
                  if (res.ok) {
                    setArchivingCustomerTarget(null);
                  }
                }}
                className="px-5 py-2 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-extrabold"
              >
                {archivingCustomerTarget.nextArchivedState ? 'تأكيد الأرشفة' : 'تأكيد الاستعادة'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
