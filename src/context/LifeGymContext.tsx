import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  createInitialDatabaseState,
  registerCustomerWithOtpChallenge,
  createCustomerByStaffManually,
  verifyEmailOtpChallenge,
  authenticateCustomerLogin,
  resendEmailOtpChallenge,
  addDependentChild,
  linkIndependentChildAccount,
  submitSubscriptionRequest,
  reviewAndActivateSubscriptionRequest,
  recordSportsSessionAttendance,
  reverseSportsSessionAttendance,
  performMembershipLifecycleOperation,
  toggleArchiveCustomerProfile,
  assignCustomerPendingSubscriptionByStaff,
  type LifeGymDatabaseState,
  type CustomerProfile,
  type StaffProfile,
  type SelfRegisterInput,
  type StaffCreateCustomerInput,
  type CustomerDependent,
  type WebsiteCmsContent,
  type GymPlan,
  type SportsPlan,
} from '../lib/domainEngine.ts';
import { auth, signInWithGooglePopup, signOutFirebaseUser, syncCustomerProfileToFirestore } from '../lib/firebase.ts';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';

export type AppViewMode = 'public' | 'portal' | 'admin';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface LifeGymContextValue {
  state: LifeGymDatabaseState;
  isLoading: boolean;
  viewMode: AppViewMode;
  setViewMode: (mode: AppViewMode) => void;
  activeCustomerUid: string;
  setActiveCustomerUid: (uid: string) => void;
  activeCustomer: CustomerProfile | undefined;
  isCustomerAuthenticated: boolean;
  setIsCustomerAuthenticated: (auth: boolean) => void;
  activeStaffId: string;
  setActiveStaffId: (id: string) => void;
  activeStaff: StaffProfile | undefined;
  firebaseUser: FirebaseUser | null;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;

  // Modals state
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  pendingOtpEmail: string | null;
  setPendingOtpEmail: (email: string | null) => void;
  subscriptionModalPlan: {
    category: 'gym' | 'martial_arts';
    planId: string;
    preselectedBeneficiaryId?: string;
  } | null;
  setSubscriptionModalPlan: (
    plan: {
      category: 'gym' | 'martial_arts';
      planId: string;
      preselectedBeneficiaryId?: string;
    } | null
  ) => void;

  // Actions
  handleCustomerLogin: (params: {
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; customer?: CustomerProfile }>;
  handleGoogleLogin: () => Promise<void>;
  handleLogout: () => Promise<void>;
  handleSelfRegister: (input: SelfRegisterInput) => Promise<{ ok: boolean; error?: string; otpCode?: string }>;
  handleVerifyOtp: (params: {
    email: string;
    otpCode: string;
    newPasswordForSetup?: string;
    confirmPasswordForSetup?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  handleResendOtp: (email: string) => Promise<{ ok: boolean; error?: string; otpCode?: string }>;
  handleStaffCreateCustomer: (input: Omit<StaffCreateCustomerInput, 'staffId'>) => Promise<{
    ok: boolean;
    error?: string;
    otpCode?: string;
  }>;
  handleArchiveCustomer: (input: {
    customerUid: string;
    archive: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  handleStaffAssignSubscription: (input: {
    customerUid: string;
    beneficiaryType?: 'self' | 'dependent';
    dependentId?: string;
    planCategory: 'gym' | 'martial_arts';
    planId: string;
    selectedSportProgramId?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  handleAddDependent: (input: {
    guardianUid: string;
    fullName: string;
    nationalId: string;
    relationship: CustomerDependent['relationship'];
    calendarType: 'gregorian' | 'hijri';
    birthDateOriginal: string;
    guardianConsent: boolean;
  }) => Promise<{ ok: boolean; error?: string; dependent?: CustomerDependent }>;
  handleLinkIndependentChild: (input: {
    guardianUid: string;
    dependentId: string;
    independentAccountEmail: string;
    independentPhoneLocalOrE164: string;
    password: string;
    guardianConsentConfirmed: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  handleSubmitSubscriptionRequest: (input: {
    requesterUid: string;
    beneficiaryType: 'self' | 'dependent';
    dependentId?: string;
    planCategory: 'gym' | 'martial_arts';
    planId: string;
    selectedSportProgramId?: string;
    paymentMethod?: 'bank_transfer' | 'mada_pos' | 'cash_at_club';
    paymentReference?: string;
  }) => Promise<{ ok: boolean; error?: string; requestNumber?: string }>;
  handleReviewRequest: (input: {
    requestId: string;
    decision: 'verify_payment_only' | 'approve_and_activate' | 'reject';
    rejectionReason?: string;
    activationStartDateISO?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  handleRecordAttendance: (input: {
    membershipId: string;
    expectedBeneficiaryId: string;
    identityVerifiedByStaff: boolean;
    attendanceDateISO?: string;
    attendanceTimeHHMM?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  handleReverseAttendance: (input: {
    attendanceId: string;
    reason: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  handleMembershipOperation: (input: {
    membershipCategory: 'gym' | 'martial_arts';
    membershipId: string;
    operationType: 'pause' | 'resume' | 'extend' | 'bonus_days' | 'freeze' | 'unfreeze' | 'renew';
    days: number;
    months?: number;
    selectedPlanId?: string;
    reason: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  handleUpdateCmsAndPlans: (payload: {
    cmsContent?: Partial<WebsiteCmsContent>;
    gymPlans?: GymPlan[];
    sportsPlans?: SportsPlan[];
  }) => Promise<void>;
  handleSubmitContactInquiry: (payload: {
    fullName: string;
    phone: string;
    subject: string;
    message: string;
  }) => Promise<boolean>;
}

const LifeGymContext = createContext<LifeGymContextValue | null>(null);

const STORAGE_KEY = 'lifegym_state_v5';
const VIEW_MODE_KEY = 'lifegym_view_mode_v5';
const ACTIVE_CUST_KEY = 'lifegym_active_cust_v5';
const AUTH_STATUS_KEY = 'lifegym_cust_auth_v5';

function sanitizeStaffNamesInState(raw: LifeGymDatabaseState): LifeGymDatabaseState {
  return {
    ...raw,
    staffProfiles: (raw.staffProfiles || []).map((s) => ({
      ...s,
      fullName: s.fullName.split(' — ')[0].trim(),
    })),
    membershipOperations: (raw.membershipOperations || []).map((op) => ({
      ...op,
      performedByStaffName: op.performedByStaffName.split(' — ')[0].trim(),
    })),
    sportsAttendance: (raw.sportsAttendance || []).map((att) => ({
      ...att,
      recordedByStaffName: att.recordedByStaffName.split(' — ')[0].trim(),
    })),
    auditLogs: (raw.auditLogs || []).map((log) => ({
      ...log,
      actorName: log.actorName.split(' — ')[0].trim(),
    })),
  };
}

export const LifeGymProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<LifeGymDatabaseState>(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed.customerProfiles) && parsed.cmsContent) {
          return sanitizeStaffNamesInState(parsed);
        }
      }
    } catch {
      // ignore storage error
    }
    return sanitizeStaffNamesInState(createInitialDatabaseState());
  });

  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewModeState] = useState<AppViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_KEY) as AppViewMode | null;
      if (saved === 'public' || saved === 'portal' || saved === 'admin') return saved;
    } catch {
      // ignore
    }
    return 'public';
  });

  const setViewMode = useCallback((mode: AppViewMode) => {
    setViewModeState(mode);
    try {
      localStorage.setItem(VIEW_MODE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const [activeCustomerUid, setActiveCustomerUidState] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_CUST_KEY) || 'cust_guardian_1';
    } catch {
      return 'cust_guardian_1';
    }
  });

  const setActiveCustomerUid = useCallback((uid: string) => {
    setActiveCustomerUidState(uid);
    try {
      localStorage.setItem(ACTIVE_CUST_KEY, uid);
    } catch {
      // ignore
    }
  }, []);

  const [isCustomerAuthenticated, setIsCustomerAuthenticatedState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTH_STATUS_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const setIsCustomerAuthenticated = useCallback((val: boolean) => {
    setIsCustomerAuthenticatedState(val);
    try {
      localStorage.setItem(AUTH_STATUS_KEY, val ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, []);

  const [activeStaffId, setActiveStaffId] = useState<string>('staff_admin_1');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingOtpEmail, setPendingOtpEmail] = useState<string | null>(null);
  const [subscriptionModalPlan, setSubscriptionModalPlan] = useState<{
    category: 'gym' | 'martial_arts';
    planId: string;
    preselectedBeneficiaryId?: string;
  } | null>(null);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast_${Date.now()}_${Math.random()}`;
      setToasts((prev) => [{ id, type, title, description }, ...prev.slice(0, 3)]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync with backend server on mount WITHOUT overwriting newer localStorage modifications
  useEffect(() => {
    let mounted = true;
    const cachedRaw = localStorage.getItem(STORAGE_KEY);
    if (cachedRaw) {
      try {
        const cachedParsed = JSON.parse(cachedRaw);
        if (cachedParsed && Array.isArray(cachedParsed.customerProfiles) && cachedParsed.cmsContent) {
          // Ensure backend server has the exact persisted client state
          fetch('/api/state/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ state: cachedParsed }),
          }).catch(() => {});
          return () => {
            mounted = false;
          };
        }
      } catch {
        // fallback to fetching /api/state
      }
    }

    fetch('/api/state')
      .then((r) => r.json())
      .then((data) => {
        if (mounted && data?.ok && data.state) {
          setState(sanitizeStaffNamesInState(data.state));
        }
      })
      .catch(() => {
        // Fallback to local state if offline
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist to localStorage for instant cross-tab / reload continuity
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  const activeCustomer = state.customerProfiles.find((c) => c.uid === activeCustomerUid);
  const activeStaff = state.staffProfiles.find((s) => s.id === activeStaffId);

  const postApiWithFallback = async <T,>(
    endpoint: string,
    payload: unknown,
    localMutator: (draft: LifeGymDatabaseState) => T
  ): Promise<T> => {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data?.state) {
        setState(data.state);
        return data as T;
      }
    } catch {
      // Fallback to local engine execution
    }
    const clone: LifeGymDatabaseState = JSON.parse(JSON.stringify(state));
    const result = localMutator(clone);
    setState(clone);
    return result;
  };

  const handleCustomerLogin = async (params: { email: string; password: string }) => {
    setIsLoading(true);
    try {
      const res = await postApiWithFallback('/api/auth/login', params, (draft) =>
        authenticateCustomerLogin(draft, params)
      );
      if (!res.ok || !res.customer) {
        return { ok: false, error: res.error || 'تعذر تسجيل الدخول' };
      }
      setActiveCustomerUid(res.customer.uid);
      setIsCustomerAuthenticated(true);
      setAuthModalOpen(false);
      if (!subscriptionModalPlan) {
        setViewMode('portal');
      }
      pushToast('success', `تم تسجيل الدخول بنجاح — مرحباً بك ${res.customer.fullName}`);
      return { ok: true, customer: res.customer };
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const cred = await signInWithGooglePopup();
      if (cred.user) {
        pushToast('success', 'تم تسجيل الدخول عبر Google بنجاح', cred.user.email || '');
      }
    } catch (error: any) {
      pushToast('error', 'تعذر تسجيل الدخول عبر Google', error?.message);
    }
  };

  const handleLogout = async () => {
    await signOutFirebaseUser();
    setIsCustomerAuthenticated(false);
    setViewMode('public');
    pushToast('info', 'تم تسجيل الخروج بنجاح');
  };

  const handleSelfRegister = async (input: SelfRegisterInput) => {
    setIsLoading(true);
    try {
      const res = await postApiWithFallback('/api/auth/register', input, (draft) =>
        registerCustomerWithOtpChallenge(draft, input)
      );
      if (!res.ok) {
        pushToast('error', 'فشل إنشاء الحساب', res.error);
        return { ok: false, error: res.error };
      }
      setPendingOtpEmail(input.email.trim().toLowerCase());
      pushToast(
        'success',
        'تم حفظ بياناتك وإرسال رمز التحقق OTP للبريد',
        'يرجى إدخال رمز التحقق المكون من 6 أرقام لتأكيد البريد وتفعيل الحساب.'
      );
      return { ok: true, otpCode: res.otpCodeForEmailDispatch };
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (params: {
    email: string;
    otpCode: string;
    newPasswordForSetup?: string;
    confirmPasswordForSetup?: string;
  }) => {
    setIsLoading(true);
    try {
      const res = await postApiWithFallback('/api/auth/verify-otp', params, (draft) =>
        verifyEmailOtpChallenge(draft, params)
      );
      if (!res.ok) {
        pushToast('error', 'تعذر تفعيل الحساب', res.error);
        return { ok: false, error: res.error };
      }
      if (res.customer) {
        await syncCustomerProfileToFirestore(res.customer).catch(() => {});
      }
      setPendingOtpEmail(null);
      pushToast('success', 'تم تفعيل الحساب بنجاح الرجاء تسجيل الدخول للمتابعة');
      return { ok: true };
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async (email: string) => {
    const res = await postApiWithFallback('/api/auth/resend-otp', { email }, (draft) =>
      resendEmailOtpChallenge(draft, email)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر إعادة إرسال الرمز', res.error);
      return { ok: false, error: res.error };
    }
    pushToast('info', 'تم إرسال رمز تحقق OTP جديد إلى بريدك الإلكتروني');
    return { ok: true, otpCode: res.otpCodeForEmailDispatch };
  };

  const handleStaffCreateCustomer = async (input: Omit<StaffCreateCustomerInput, 'staffId'>) => {
    const fullInput: StaffCreateCustomerInput = {
      ...input,
      staffId: activeStaffId,
    };
    const res = await postApiWithFallback('/api/staff/create-customer', fullInput, (draft) =>
      createCustomerByStaffManually(draft, fullInput)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر إضافة العميل', res.error);
      return { ok: false, error: res.error };
    }
    pushToast(
      'success',
      'تمت إضافة العميل الجديد في سجل العملاء الجدد وإرسال رمز التفعيل OTP لبريده'
    );
    return { ok: true, otpCode: res.otpCodeForEmailDispatch };
  };

  const handleArchiveCustomer = async (input: { customerUid: string; archive: boolean }) => {
    const payload = { ...input, staffId: activeStaffId };
    const res = await postApiWithFallback('/api/staff/archive-customer', payload, (draft) =>
      toggleArchiveCustomerProfile(draft, payload)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر أرشفة العميل', res.error);
      return { ok: false, error: res.error };
    }
    pushToast(
      'success',
      input.archive
        ? `تمت أرشفة ملف العميل (${res.customer?.fullName || ''}) بنجاح`
        : `تمت استعادة ملف العميل (${res.customer?.fullName || ''}) من الأرشيف`
    );
    return { ok: true };
  };

  const handleStaffAssignSubscription = async (input: {
    customerUid: string;
    beneficiaryType?: 'self' | 'dependent';
    dependentId?: string;
    planCategory: 'gym' | 'martial_arts';
    planId: string;
    selectedSportProgramId?: string;
  }) => {
    const payload = { ...input, staffId: activeStaffId };
    const res = await postApiWithFallback('/api/staff/assign-subscription', payload, (draft) =>
      assignCustomerPendingSubscriptionByStaff(draft, payload)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر إضافة الاشتراك للعميل', res.error);
      return { ok: false, error: res.error };
    }
    pushToast(
      'success',
      'تمت إضافة الاشتراك في صفحة العميل بانتظار تأكيد الدفع لتفعيله'
    );
    return { ok: true };
  };

  const handleAddDependent = async (input: {
    guardianUid: string;
    fullName: string;
    nationalId: string;
    relationship: CustomerDependent['relationship'];
    calendarType: 'gregorian' | 'hijri';
    birthDateOriginal: string;
    guardianConsent: boolean;
  }) => {
    const res = await postApiWithFallback('/api/dependents/add', input, (draft) =>
      addDependentChild(draft, input)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر إضافة ملف الطفل', res.error);
      return { ok: false, error: res.error };
    }
    pushToast('success', `تمت إضافة ملف (${input.fullName}) بنجاح`);
    return { ok: true, dependent: res.dependent };
  };

  const handleLinkIndependentChild = async (input: {
    guardianUid: string;
    dependentId: string;
    independentAccountEmail: string;
    independentPhoneLocalOrE164: string;
    password: string;
    guardianConsentConfirmed: boolean;
  }) => {
    const res = await postApiWithFallback('/api/dependents/link-account', input, (draft) =>
      linkIndependentChildAccount(draft, input)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر ربط الحساب المستقل', res.error);
      return { ok: false, error: res.error };
    }
    pushToast(
      'success',
      'تم إنشاء وربط الحساب المستقل بنجاح دون تكرار لملف الطفل أو عضويته',
      'يظهر الآن نفس الاشتراك وسجل الحضور ورصيد الحصص في الحسابين مباشرة.'
    );
    return { ok: true };
  };

  const handleSubmitSubscriptionRequest = async (input: {
    requesterUid: string;
    beneficiaryType: 'self' | 'dependent';
    dependentId?: string;
    planCategory: 'gym' | 'martial_arts';
    planId: string;
    selectedSportProgramId?: string;
    paymentMethod?: 'bank_transfer' | 'mada_pos' | 'cash_at_club';
    paymentReference?: string;
  }) => {
    const res = await postApiWithFallback('/api/requests/submit', input, (draft) =>
      submitSubscriptionRequest(draft, input)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر تقديم طلب الاشتراك', res.error);
      return { ok: false, error: res.error };
    }
    pushToast(
      'success',
      `تم استلام طلب الاشتراك رقم ${res.request?.requestNumber}`,
      'تواصل معنا أو توجه لفرعنا لاعتماد وتفعيل الاشتراك.'
    );
    return { ok: true, requestNumber: res.request?.requestNumber };
  };

  const handleReviewRequest = async (input: {
    requestId: string;
    decision: 'verify_payment_only' | 'approve_and_activate' | 'reject';
    rejectionReason?: string;
    activationStartDateISO?: string;
  }) => {
    const payload = { ...input, staffId: activeStaffId };
    const res = await postApiWithFallback('/api/requests/review', payload, (draft) =>
      reviewAndActivateSubscriptionRequest(draft, payload)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر تنفيذ الإجراء على الطلب', res.error);
      return { ok: false, error: res.error };
    }
    if (input.decision === 'approve_and_activate') {
      pushToast('success', 'تم تأكيد الدفع وتفعيل العضوية بنجاح!');
    } else if (input.decision === 'verify_payment_only') {
      pushToast('info', 'تم توثيق التحصيل المالي للطلب');
    } else {
      pushToast('info', 'تم رفض الطلب وتحديث حالته');
    }
    return { ok: true };
  };

  const handleRecordAttendance = async (input: {
    membershipId: string;
    expectedBeneficiaryId: string;
    identityVerifiedByStaff: boolean;
    attendanceDateISO?: string;
    attendanceTimeHHMM?: string;
  }) => {
    const payload = { ...input, staffId: activeStaffId };
    const res = await postApiWithFallback('/api/attendance/checkin', payload, (draft) =>
      recordSportsSessionAttendance(draft, payload)
    );
    if (!res.ok) {
      pushToast('error', 'رفض تسجيل الحضور', res.error);
      return { ok: false, error: res.error };
    }
    pushToast(
      'success',
      `تم تسجيل حضور (${res.attendance?.beneficiaryName}) وخصم حصة واحدة`,
      `الرصيد المتبقي الآن: ${res.attendance?.remainingBalanceAfter} حصص (تم التحديث في حساب الأب والابن مباشرة)`
    );
    return { ok: true };
  };

  const handleReverseAttendance = async (input: { attendanceId: string; reason: string }) => {
    const payload = { ...input, staffId: activeStaffId };
    const res = await postApiWithFallback('/api/attendance/reverse', payload, (draft) =>
      reverseSportsSessionAttendance(draft, payload)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر عكس سجل الحضور', res.error);
      return { ok: false, error: res.error };
    }
    pushToast(
      'info',
      'تم عكس الحضور المسجل بالخطأ وإعادة الحصة إلى رصيد المستفيد',
      `تم توثيق السبب في سجل التدقيق.`
    );
    return { ok: true };
  };

  const handleMembershipOperation = async (input: {
    membershipCategory: 'gym' | 'martial_arts';
    membershipId: string;
    operationType: 'pause' | 'resume' | 'extend' | 'bonus_days' | 'freeze' | 'unfreeze' | 'renew';
    days: number;
    months?: number;
    selectedPlanId?: string;
    reason: string;
  }) => {
    const payload = { ...input, staffId: activeStaffId };
    const res = await postApiWithFallback('/api/memberships/operation', payload, (draft) =>
      performMembershipLifecycleOperation(draft, payload)
    );
    if (!res.ok) {
      pushToast('error', 'تعذر تنفيذ عملية العضوية', res.error);
      return { ok: false, error: res.error };
    }
    pushToast('success', 'تم تنفيذ الإجراء على العضوية وتوثيقه في السجل الإداري');
    return { ok: true };
  };

  const handleUpdateCmsAndPlans = async (payload: {
    cmsContent?: Partial<WebsiteCmsContent>;
    gymPlans?: GymPlan[];
    sportsPlans?: SportsPlan[];
  }) => {
    await postApiWithFallback('/api/cms/update', payload, (draft) => {
      if (payload.cmsContent) {
        draft.cmsContent = {
          ...draft.cmsContent,
          ...payload.cmsContent,
          updatedAt: new Date().toISOString(),
        };
      }
      if (payload.gymPlans) {
        draft.gymPlans = payload.gymPlans;
      }
      if (payload.sportsPlans) {
        draft.sportsPlans = payload.sportsPlans;
      }
      return { ok: true };
    });
    pushToast('success', 'تم حفظ التعديلات وتحديث الموقع العام مباشرة');
  };

  const handleSubmitContactInquiry = async (payload: {
    fullName: string;
    phone: string;
    subject: string;
    message: string;
  }) => {
    await postApiWithFallback('/api/contact/submit', payload, (draft) => {
      draft.contactInquiries.unshift({
        id: `inq_${Date.now()}`,
        ...payload,
        status: 'new',
        createdAt: new Date().toISOString(),
      });
      return { ok: true };
    });
    pushToast('success', 'تم إرسال استفسارك إلى فريق لايف جيم بنجاح');
    return true;
  };

  return (
    <LifeGymContext.Provider
      value={{
        state,
        isLoading,
        viewMode,
        setViewMode,
        activeCustomerUid,
        setActiveCustomerUid,
        activeCustomer,
        isCustomerAuthenticated,
        setIsCustomerAuthenticated,
        activeStaffId,
        setActiveStaffId,
        activeStaff,
        firebaseUser,
        toasts,
        pushToast,
        dismissToast,
        authModalOpen,
        setAuthModalOpen,
        pendingOtpEmail,
        setPendingOtpEmail,
        subscriptionModalPlan,
        setSubscriptionModalPlan,
        handleCustomerLogin,
        handleGoogleLogin,
        handleLogout,
        handleSelfRegister,
        handleVerifyOtp,
        handleResendOtp,
        handleStaffCreateCustomer,
        handleArchiveCustomer,
        handleStaffAssignSubscription,
        handleAddDependent,
        handleLinkIndependentChild,
        handleSubmitSubscriptionRequest,
        handleReviewRequest,
        handleRecordAttendance,
        handleReverseAttendance,
        handleMembershipOperation,
        handleUpdateCmsAndPlans,
        handleSubmitContactInquiry,
      }}
    >
      {children}
    </LifeGymContext.Provider>
  );
};

export function useLifeGym() {
  const ctx = useContext(LifeGymContext);
  if (!ctx) {
    throw new Error('useLifeGym must be used inside LifeGymProvider');
  }
  return ctx;
}
