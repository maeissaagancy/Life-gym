import React, { useState } from 'react';
import { useLifeGym } from '../context/LifeGymContext.tsx';
import { LifeGymSelect } from './BrandVisuals.tsx';
import {
  SaudiPhoneInput,
  SaudiNationalIdInput,
  BirthDateInput,
} from './SaudiInputs.tsx';
import {
  CalendarType,
  checkMartialArtsAgeEligibility,
  calculateExactAgeYears,
} from '../lib/validators.ts';
import { isCustomerRecordComplete } from '../lib/domainEngine.ts';
import {
  X,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  Lock,
  UserPlus,
  LogIn,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Copy,
  RefreshCw,
  CreditCard,
  Users,
  UserCheck,
  MapPin,
  Phone,
  MessageCircle,
  Sparkles,
} from 'lucide-react';

export const AuthAndSubscriptionModals: React.FC = () => {
  const {
    state,
    authModalOpen,
    setAuthModalOpen,
    pendingOtpEmail,
    setPendingOtpEmail,
    subscriptionModalPlan,
    setSubscriptionModalPlan,
    activeCustomer,
    isCustomerAuthenticated,
    setViewMode,
    handleCustomerLogin,
    handleSelfRegister,
    handleVerifyOtp,
    handleResendOtp,
    handleSubmitSubscriptionRequest,
    pushToast,
  } = useLifeGym();

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'otp' | 'staff_setup'>('login');

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [activationSuccessMsg, setActivationSuccessMsg] = useState<string | null>(null);

  // Registration form state
  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [email, setEmail] = useState('');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [calendarType, setCalendarType] = useState<CalendarType>('gregorian');
  const [birthDateOriginal, setBirthDateOriginal] = useState('25/05/2002');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // OTP Verification state
  const [otpEmailInput, setOtpEmailInput] = useState('');
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [setupNewPassword, setSetupNewPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');

  // Subscription Modal state
  const [beneficiaryType, setBeneficiaryType] = useState<'self' | 'dependent'>('self');
  const [selectedDependentId, setSelectedDependentId] = useState<string>('');
  const [selectedSportProgramId, setSelectedSportProgramId] = useState<string>('prog_kickboxing');
  const [includeMartialArtsAddon, setIncludeMartialArtsAddon] = useState<boolean>(false);
  const [selectedAddonSportPlanId, setSelectedAddonSportPlanId] = useState<string>('sport_plan_1m');
  const [subError, setSubError] = useState<string | null>(null);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<{
    requestNumbers: string[];
    summaryTitles: string[];
  } | null>(null);

  const effectiveOtpEmail = (pendingOtpEmail || otpEmailInput).trim();
  const targetOtpCustomer = effectiveOtpEmail
    ? state.customerProfiles.find(
        (c) => c.email.toLowerCase() === effectiveOtpEmail.toLowerCase()
      )
    : undefined;
  const isTargetOtpCustomerValidInAdmin =
    Boolean(targetOtpCustomer) && isCustomerRecordComplete(targetOtpCustomer);

  const latestEmailForOtp = isTargetOtpCustomerValidInAdmin
    ? state.dispatchedEmails.find(
        (m) => m.toEmail.toLowerCase() === effectiveOtpEmail.toLowerCase()
      )
    : undefined;

  const needsPasswordSetup =
    isTargetOtpCustomerValidInAdmin &&
    (targetOtpCustomer?.accountStatus === 'pending_setup' ||
      !targetOtpCustomer?.passwordHash ||
      authTab === 'staff_setup');

  const onSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = await handleCustomerLogin({
      email: loginEmail,
      password: loginPassword,
    });
    if (!res.ok) {
      setFormError(res.error || 'تعذر تسجيل الدخول');
      return;
    }
    setActivationSuccessMsg(null);
    setLoginPassword('');
  };

  const onSubmitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setActivationSuccessMsg(null);
    const res = await handleSelfRegister({
      fullName,
      nationalId,
      email,
      phoneLocalOrE164: phoneLocal,
      calendarType,
      birthDateOriginal,
      password,
      confirmPassword,
    });
    if (!res.ok) {
      setFormError(res.error || 'تعذر إنشاء الحساب');
      return;
    }
    setOtpEmailInput(email.trim().toLowerCase());
    setAuthTab('otp');
  };

  const onSubmitOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const targetMail = (pendingOtpEmail || otpEmailInput).trim().toLowerCase();
    const matchedCustomer = state.customerProfiles.find(
      (c) => c.email.toLowerCase() === targetMail
    );

    if (!matchedCustomer || !isCustomerRecordComplete(matchedCustomer)) {
      setFormError('لا يوجد بيانات للتفعيل الرجاء انشاء حساب لتتمكن من تسجيل الدخول');
      return;
    }

    const res = await handleVerifyOtp({
      email: targetMail,
      otpCode: otpCodeInput,
      newPasswordForSetup: needsPasswordSetup ? setupNewPassword : undefined,
      confirmPasswordForSetup: needsPasswordSetup ? setupConfirmPassword : undefined,
    });
    if (!res.ok) {
      setFormError(res.error || 'رمز التحقق غير صحيح');
    } else {
      setOtpCodeInput('');
      setSetupNewPassword('');
      setSetupConfirmPassword('');
      setLoginEmail(targetMail);
      setActivationSuccessMsg('تم تفعيل الحساب بنجاح الرجاء تسجيل الدخول للمتابعة');
      setAuthTab('login');
    }
  };

  // Render Subscription Request Modal if open and customer is logged in
  if (subscriptionModalPlan && activeCustomer && isCustomerAuthenticated && !authModalOpen) {
    const isGym = subscriptionModalPlan.category === 'gym';
    const publishedGymPlans = state.gymPlans.filter((p) => p.isPublished);
    const publishedSportsPlans = state.sportsPlans.filter((p) => p.isPublished);

    const gymPlan = isGym
      ? state.gymPlans.find((p) => p.id === subscriptionModalPlan.planId) || publishedGymPlans[0] || state.gymPlans[0]
      : null;
    const sportsPlan = !isGym
      ? state.sportsPlans.find((p) => p.id === subscriptionModalPlan.planId) || publishedSportsPlans[0] || state.sportsPlans[0]
      : null;

    const myChildren = state.customerDependents.filter(
      (d) => d.guardianUid === activeCustomer.uid
    );

    const effectiveBeneficiaryType =
      subscriptionModalPlan.preselectedBeneficiaryId ? 'dependent' : beneficiaryType;
    const effectiveDependentId =
      subscriptionModalPlan.preselectedBeneficiaryId ||
      selectedDependentId ||
      myChildren[0]?.id ||
      '';

    const selectedChild = myChildren.find((c) => c.id === effectiveDependentId);
    const beneficiaryDob =
      effectiveBeneficiaryType === 'dependent' && selectedChild
        ? selectedChild.birthDateGregorian
        : activeCustomer.birthDateGregorian;

    const maxAge = sportsPlan?.maxAgeYears || state.cmsContent.maxMartialArtsAgeDefault || 25;
    const beneficiaryAgeYears = calculateExactAgeYears(beneficiaryDob);
    const isUnder25ForMartialArts = beneficiaryAgeYears < 25;
    const ageEligibility = !isGym
      ? checkMartialArtsAgeEligibility(beneficiaryDob, maxAge)
      : { eligible: true, ageYears: beneficiaryAgeYears, maxAgeYears: 99 };

    const addonSportsPlan =
      state.sportsPlans.find((p) => p.id === selectedAddonSportPlanId) ||
      publishedSportsPlans[0] ||
      state.sportsPlans[0];

    const whatsappDigits = (state.cmsContent.socialLinks?.whatsapp || state.cmsContent.whatsappE164 || '+966564558815').replace(/[^\d]/g, '');
    const whatsappHref = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
      `مرحباً لايف جيم، قمت بتقديم طلب اشتراك باسم (${activeCustomer.fullName}) وأرغب في اعتماد وتفعيل الاشتراك.`
    )}`;
    const googleMapsHref = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      `${state.cmsContent.clubNameAr} ${state.cmsContent.addressText}`
    )}`;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تقديم طلب اشتراك جديد"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      >
        <div className="w-full max-w-xl rounded-3xl bg-[#1B251E] border border-[#334238] p-6 md:p-8 shadow-2xl my-8">
          <div className="flex items-center justify-between pb-4 border-b border-[#334238]">
            <div>
              <h3 className="text-xl font-black text-white">
                {submittedConfirmation
                  ? 'تم إرسال طلب الاشتراك بنجاح'
                  : `تقديم طلب اشتراك — ${isGym ? gymPlan?.name : sportsPlan?.name}`}
              </h3>
              <p className="text-xs text-[#A6B5AA] mt-1">
                {submittedConfirmation
                  ? 'يرجى التواصل معنا أو زيارة الفرع لاعتماد وتفعيل الاشتراك فوراً.'
                  : 'اختر الباقة المناسبة لك؛ يتم التفعيل بعد الاعتماد من إدارة النادي.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSubmittedConfirmation(null);
                setIncludeMartialArtsAddon(false);
                setSubscriptionModalPlan(null);
                setSubError(null);
              }}
              aria-label="إغلاق نافذة الاشتراك"
              className="p-2 rounded-xl bg-[#202A23] text-[#A6B5AA] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {submittedConfirmation ? (
            <div className="mt-6 space-y-5">
              <div className="p-5 rounded-2xl bg-[#18261C] border border-[#39A751]/50 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-[#39A751] mx-auto" />
                <div className="text-base font-black text-white">
                  تم تسجيل طلبك رقم ({submittedConfirmation.requestNumbers.join(' ، ')})
                </div>
                <div className="text-xs text-[#A6B5AA]">
                  {submittedConfirmation.summaryTitles.join(' + ')}
                </div>
              </div>

              {/* Required Contact & Branch Note */}
              <div className="p-4 rounded-2xl bg-[#0A0D0B] border border-[#39A751]/40 space-y-2.5">
                <div className="text-xs font-extrabold text-[#39A751] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>ملحوظة هامة لاعتماد وتفعيل الاشتراك:</span>
                </div>
                <p className="text-xs text-white leading-relaxed">
                  تواصل معنا عن طريق رقم الجوال:{' '}
                  <span className="font-black text-[#39A751] tabular-nums" dir="ltr">
                    {state.cmsContent.phoneLocal}
                  </span>{' '}
                  أو توجه لفرعنا:{' '}
                  <span className="font-bold text-white">{state.cmsContent.addressText}</span> — لاعتماد وتفعيل الاشتراك.
                </p>
              </div>

              {/* 3 Post-Confirmation Action Buttons: WhatsApp, Google Maps, Close */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-3 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>واتساب مباشر مع الجيم</span>
                </a>
                <a
                  href={googleMapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-3 rounded-xl bg-[#202A23] hover:bg-[#28352C] border border-[#39A751]/40 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <MapPin className="w-4 h-4 text-[#39A751]" />
                  <span>موقعنا على خرائط جوجل</span>
                </a>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSubmittedConfirmation(null);
                  setIncludeMartialArtsAddon(false);
                  setSubscriptionModalPlan(null);
                  setViewMode('portal');
                }}
                className="w-full py-2.5 rounded-xl bg-[#0A0D0B] hover:bg-[#141A16] border border-[#334238] text-[#A6B5AA] hover:text-white text-xs font-bold transition-colors"
              >
                إغلاق الصفحة
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {/* Category & Package Selection */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="select-subscription-package" className="block text-xs font-bold text-[#A6B5AA]">
                    اختر الباقة المناسبة لك <span className="text-[#39A751]">*</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSubscriptionModalPlan({
                          ...subscriptionModalPlan,
                          category: 'gym',
                          planId: publishedGymPlans[0]?.id || state.gymPlans[0]?.id || 'gym_plan_3m',
                        });
                        setSubError(null);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        isGym
                          ? 'bg-[#39A751] text-[#0A0D0B] border-[#39A751]'
                          : 'bg-[#0A0D0B] text-[#A6B5AA] border-[#334238]'
                      }`}
                    >
                      باقات الجيم واللياقة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSubscriptionModalPlan({
                          ...subscriptionModalPlan,
                          category: 'martial_arts',
                          planId: publishedSportsPlans[0]?.id || state.sportsPlans[0]?.id || 'sport_plan_1m',
                        });
                        setIncludeMartialArtsAddon(false);
                        setSubError(null);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        !isGym
                          ? 'bg-[#39A751] text-[#0A0D0B] border-[#39A751]'
                          : 'bg-[#0A0D0B] text-[#A6B5AA] border-[#334238]'
                      }`}
                    >
                      باقات الألعاب القتالية
                    </button>
                  </div>
                </div>

                <LifeGymSelect
                  id="select-subscription-package"
                  ariaLabel="اختر الباقة المناسبة لك"
                  value={isGym ? (gymPlan?.id || '') : (sportsPlan?.id || '')}
                  onChange={(val) => {
                    setSubscriptionModalPlan({
                      ...subscriptionModalPlan,
                      planId: val,
                    });
                    setSubError(null);
                  }}
                  options={
                    isGym
                      ? (publishedGymPlans.length > 0 ? publishedGymPlans : state.gymPlans).map((p) => ({
                          value: p.id,
                          label: `${p.name} — ${p.priceSar} ريال (بدلاً من ${p.previousPriceSar} ريال)`,
                        }))
                      : (publishedSportsPlans.length > 0 ? publishedSportsPlans : state.sportsPlans).map((p) => ({
                          value: p.id,
                          label: `${p.name} — ${p.priceSar} ريال (بدلاً من ${p.previousPriceSar} ريال)`,
                        }))
                  }
                />
              </div>

              {/* Plan Summary */}
              <div className="p-4 rounded-2xl bg-[#18261C] border border-[#334238] flex items-center justify-between">
                <div>
                  <span className="text-xs text-[#39A751] font-bold">
                    {isGym ? 'عضوية اللياقة البدنية والحديد' : 'أكاديمية الألعاب القتالية (12 حصة شهريًا)'}
                  </span>
                  <h4 className="text-lg font-extrabold text-white mt-0.5">
                    {isGym ? gymPlan?.name : sportsPlan?.name}
                  </h4>
                </div>
                <div className="text-left">
                  <div className="text-2xl font-black text-[#39A751] tabular-nums">
                    {isGym ? gymPlan?.priceSar : sportsPlan?.priceSar} ريال
                  </div>
                  <div className="text-xs text-[#A6B5AA] line-through tabular-nums">
                    {isGym ? gymPlan?.previousPriceSar : sportsPlan?.previousPriceSar} ريال
                  </div>
                </div>
              </div>

              {/* Beneficiary Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#A6B5AA]">
                  تحديد المستفيد الفعلي من الاشتراك <span className="text-[#39A751]">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSubscriptionModalPlan({
                        ...subscriptionModalPlan,
                        preselectedBeneficiaryId: undefined,
                      });
                      setBeneficiaryType('self');
                      setSubError(null);
                    }}
                    className={`p-3 rounded-xl border text-right transition-colors ${
                      effectiveBeneficiaryType === 'self'
                        ? 'bg-[#18261C] border-[#39A751] text-white'
                        : 'bg-[#0A0D0B] border-[#334238] text-[#A6B5AA]'
                    }`}
                  >
                    <div className="text-sm font-bold">اشتراك شخصي لي</div>
                    <div className="text-[11px] text-[#A6B5AA] mt-0.5">
                      {activeCustomer.fullName} ({calculateExactAgeYears(activeCustomer.birthDateGregorian)} سنة)
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBeneficiaryType('dependent');
                      setSubError(null);
                    }}
                    className={`p-3 rounded-xl border text-right transition-colors ${
                      effectiveBeneficiaryType === 'dependent'
                        ? 'bg-[#18261C] border-[#39A751] text-white'
                        : 'bg-[#0A0D0B] border-[#334238] text-[#A6B5AA]'
                    }`}
                  >
                    <div className="text-sm font-bold flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#39A751]" />
                      <span>لأحد أطفالي / التابعين</span>
                    </div>
                    <div className="text-[11px] text-[#A6B5AA] mt-0.5">
                      {myChildren.length > 0 ? `لديك ${myChildren.length} أطفال مسجلين` : 'أضف طفلاً من الصفحة الشخصية'}
                    </div>
                  </button>
                </div>
              </div>

              {effectiveBeneficiaryType === 'dependent' && (
                <div className="space-y-2">
                  <label htmlFor="select-dependent-beneficiary" className="block text-xs font-bold text-[#A6B5AA]">
                    اختر الطفل المستفيد
                  </label>
                  {myChildren.length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200">
                      لا يوجد أطفال مضافون في حسابك حاليًا. يمكنك إضافة أطفالك من الصفحة الشخصية.
                    </div>
                  ) : (
                    <LifeGymSelect
                      id="select-dependent-beneficiary"
                      ariaLabel="اختر الطفل المستفيد"
                      value={effectiveDependentId}
                      onChange={(val) => {
                        setSelectedDependentId(val);
                        setSubscriptionModalPlan({
                          ...subscriptionModalPlan,
                          preselectedBeneficiaryId: val,
                        });
                      }}
                      options={myChildren.map((child) => ({
                        value: child.id,
                        label: `${child.fullName} — (${child.relationship} · العمر: ${calculateExactAgeYears(child.birthDateGregorian)} سنة)`,
                      }))}
                    />
                  )}
                </div>
              )}

              {/* Optional Martial Arts Add-on when Gym plan is selected and beneficiary age < 25 */}
              {isGym && isUnder25ForMartialArts && (
                <div className="p-4 rounded-2xl bg-[#141E17] border border-[#39A751]/40 space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={includeMartialArtsAddon}
                        onChange={(e) => setIncludeMartialArtsAddon(e.target.checked)}
                        className="w-4 h-4 accent-[#39A751] rounded"
                      />
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          إضافة اشتراك الألعاب القتالية (متاح لأن السن أقل من 25 سنة — {beneficiaryAgeYears} سنة)
                        </div>
                        <div className="text-[11px] text-[#A6B5AA]">
                          اختر اللعبة القتالية والباقة المناسبة لإضافتها مع طلبك
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-[#39A751]/20 text-[#39A751] text-[10px] font-bold">
                      اختياري
                    </span>
                  </label>

                  {includeMartialArtsAddon && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#334238]">
                      <div>
                        <label htmlFor="addon-sport-program" className="block text-[11px] font-bold text-[#A6B5AA] mb-1">
                          اللعبة القتالية
                        </label>
                        <LifeGymSelect
                          id="addon-sport-program"
                          ariaLabel="اللعبة القتالية"
                          value={selectedSportProgramId}
                          onChange={(val) => setSelectedSportProgramId(val)}
                          options={state.sportsPrograms.map((sp) => ({
                            value: sp.id,
                            label: sp.nameAr,
                          }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="addon-sport-plan" className="block text-[11px] font-bold text-[#A6B5AA] mb-1">
                          باقة الألعاب القتالية
                        </label>
                        <LifeGymSelect
                          id="addon-sport-plan"
                          ariaLabel="باقة الألعاب القتالية"
                          value={addonSportsPlan?.id || ''}
                          onChange={(val) => setSelectedAddonSportPlanId(val)}
                          options={(publishedSportsPlans.length > 0 ? publishedSportsPlans : state.sportsPlans).map(
                            (sp) => ({
                              value: sp.id,
                              label: `${sp.name} — ${sp.priceSar} ريال`,
                            })
                          )}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Martial Arts Sport & Age Check when Martial Arts category is selected */}
              {!isGym && (
                <div className="space-y-4">
                  <div>
                    <label htmlFor="select-sport-program" className="block text-xs font-bold text-[#A6B5AA] mb-1.5">
                      اختر الرياضة القتالية المعتمدة (رصيد الباقة 12 حصة شهريًا)
                    </label>
                    <LifeGymSelect
                      id="select-sport-program"
                      ariaLabel="اختر الرياضة القتالية المعتمدة"
                      value={selectedSportProgramId}
                      onChange={(val) => setSelectedSportProgramId(val)}
                      options={state.sportsPrograms.map((sp) => ({
                        value: sp.id,
                        label: sp.nameAr,
                      }))}
                    />
                  </div>

                  {/* Age Limit Banner */}
                  <div
                    className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                      ageEligibility.eligible
                        ? 'bg-[#18261C] border-[#39A751]/40 text-white'
                        : 'bg-red-950/40 border-red-500/40 text-red-200'
                    }`}
                  >
                    {ageEligibility.eligible ? (
                      <CheckCircle2 className="w-4 h-4 text-[#39A751] shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold">
                        شرط العمر للألعاب القتالية (الحد الأقصى للمستفيد: {maxAge} سنة)
                      </div>
                      <p className="mt-0.5 text-[#A6B5AA]">
                        {ageEligibility.eligible
                          ? `المستفيد المختار عمره (${ageEligibility.ageYears} سنة) ويستوفي شروط القبول في الألعاب القتالية.`
                          : ageEligibility.reason}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Contact & Branch Note for Approval & Activation */}
              <div className="p-4 rounded-2xl bg-[#0A0D0B] border border-[#39A751]/40 space-y-2">
                <div className="text-xs font-extrabold text-[#39A751] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  <span>ملحوظة لاعتماد وتفعيل الاشتراك:</span>
                </div>
                <p className="text-xs text-white leading-relaxed">
                  تواصل معنا عن طريق رقم الجوال:{' '}
                  <span className="font-black text-[#39A751] tabular-nums" dir="ltr">
                    {state.cmsContent.phoneLocal}
                  </span>{' '}
                  أو توجه لفرعنا:{' '}
                  <span className="font-bold text-white">{state.cmsContent.addressText}</span> — لاعتماد وتفعيل الاشتراك.
                </p>
              </div>

              {subError && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-300">
                  {subError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedConfirmation(null);
                    setIncludeMartialArtsAddon(false);
                    setSubscriptionModalPlan(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#202A23] text-[#A6B5AA] hover:text-white text-sm font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={!ageEligibility.eligible}
                  onClick={async () => {
                    setSubError(null);
                    const primaryPlanId = isGym ? (gymPlan?.id || subscriptionModalPlan.planId) : (sportsPlan?.id || subscriptionModalPlan.planId);
                    const res = await handleSubmitSubscriptionRequest({
                      requesterUid: activeCustomer.uid,
                      beneficiaryType: effectiveBeneficiaryType,
                      dependentId:
                        effectiveBeneficiaryType === 'dependent' ? effectiveDependentId : undefined,
                      planCategory: subscriptionModalPlan.category,
                      planId: primaryPlanId,
                      selectedSportProgramId: !isGym ? selectedSportProgramId : undefined,
                    });
                    if (!res.ok) {
                      setSubError(res.error || 'تعذر إرسال الطلب');
                      return;
                    }
                    const nums: string[] = [res.requestNumber || 'REQ'];
                    const titles: string[] = [isGym ? (gymPlan?.name || '') : (sportsPlan?.name || '')];

                    if (isGym && isUnder25ForMartialArts && includeMartialArtsAddon && addonSportsPlan) {
                      const addonRes = await handleSubmitSubscriptionRequest({
                        requesterUid: activeCustomer.uid,
                        beneficiaryType: effectiveBeneficiaryType,
                        dependentId:
                          effectiveBeneficiaryType === 'dependent' ? effectiveDependentId : undefined,
                        planCategory: 'martial_arts',
                        planId: addonSportsPlan.id,
                        selectedSportProgramId,
                      });
                      if (addonRes.ok && addonRes.requestNumber) {
                        nums.push(addonRes.requestNumber);
                        titles.push(addonSportsPlan.name);
                      }
                    }

                    setSubmittedConfirmation({
                      requestNumbers: nums,
                      summaryTitles: titles,
                    });
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] disabled:opacity-40 text-[#0A0D0B] font-extrabold text-sm flex items-center gap-2 transition-colors"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>تأكيد وإرسال طلب الاشتراك</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!authModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تسجيل الدخول وإنشاء الحساب وتأكيد البريد"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-[#1B251E] border border-[#334238] p-6 md:p-8 shadow-2xl my-8">
        <div className="flex items-center justify-between pb-4 border-b border-[#334238]">
          <div>
            <h3 className="text-xl font-black text-white">
              تسجيل الدخول والحساب — LIFE GYM | لايف جيم
            </h3>
            <p className="text-xs text-[#A6B5AA] mt-0.5">
              سجّل دخولك للوصول إلى الصفحة الشخصية، أو أنشئ حسابك الجديد وفعّله عبر رمز التحقق OTP
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="إغلاق نافذة الحساب"
            className="p-2 rounded-xl bg-[#202A23] text-[#A6B5AA] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* If already logged in, offer quick button to go straight to الصفحة الشخصية */}
        {isCustomerAuthenticated && activeCustomer && (
          <div className="mt-4 p-3.5 rounded-2xl bg-[#18261C] border border-[#39A751]/60 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-white font-bold flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#39A751]" />
              <span>أنت مسجل الدخول حاليًا باسم: {activeCustomer.fullName}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setAuthModalOpen(false);
                setViewMode('portal');
              }}
              className="px-4 py-1.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-extrabold transition-colors"
            >
              فتح الصفحة الشخصية
            </button>
          </div>
        )}

        {/* Rounded Inner Tabs: 1. تسجيل الدخول | 2. إنشاء حساب | 3. تأكيد البريد / تفعيل الحساب */}
        <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#0A0D0B] border border-[#334238] mt-5">
          <button
            type="button"
            onClick={() => {
              setAuthTab('login');
              setFormError(null);
            }}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              authTab === 'login'
                ? 'bg-[#39A751] text-[#0A0D0B]'
                : 'text-[#A6B5AA] hover:text-white'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>تسجيل الدخول</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab('register');
              setFormError(null);
              setActivationSuccessMsg(null);
            }}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              authTab === 'register'
                ? 'bg-[#39A751] text-[#0A0D0B]'
                : 'text-[#A6B5AA] hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>إنشاء حساب</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab('otp');
              setFormError(null);
              setActivationSuccessMsg(null);
            }}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              authTab === 'otp'
                ? 'bg-[#39A751] text-[#0A0D0B]'
                : 'text-[#A6B5AA] hover:text-white'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>تأكيد البريد / تفعيل الحساب</span>
          </button>
        </div>

        {/* =====================================================
            TAB 1: تسجيل الدخول (البريد الإلكتروني + كلمة المرور + زر تسجيل الدخول)
           ===================================================== */}
        {authTab === 'login' && (
          <form onSubmit={onSubmitLogin} className="mt-5 space-y-4">
            {activationSuccessMsg && (
              <div className="p-4 rounded-2xl bg-[#18261C] border-2 border-[#39A751] flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#39A751] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-black text-white">{activationSuccessMsg}</div>
                  <p className="text-xs text-[#A6B5AA] mt-0.5">
                    أدخل كلمة المرور الخاصة بك أدناه للدخول إلى الصفحة الشخصية.
                  </p>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="login-email-input" className="block text-xs font-bold text-[#A6B5AA] mb-1.5">
                البريد الإلكتروني <span className="text-[#39A751]">*</span>
              </label>
              <div className="relative">
                <input
                  id="login-email-input"
                  dir="ltr"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="member@example.sa"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none text-left"
                />
                <Mail className="w-4 h-4 text-[#A6B5AA] absolute right-3.5 top-3 pointer-events-none" />
              </div>
            </div>

            <div>
              <label htmlFor="login-password-input" className="block text-xs font-bold text-[#A6B5AA] mb-1.5">
                كلمة المرور <span className="text-[#39A751]">*</span>
              </label>
              <div className="relative">
                <input
                  id="login-password-input"
                  dir="ltr"
                  type={showLoginPass ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none text-left"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPass(!showLoginPass)}
                  aria-label={showLoginPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute right-3 top-2.5 text-[#A6B5AA] hover:text-white"
                >
                  {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {formError && (
              <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 flex items-center justify-between gap-3">
                <span>{formError}</span>
                {formError.includes('انشاء حساب') && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setAuthTab('register');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#39A751] text-[#0A0D0B] font-extrabold whitespace-nowrap shrink-0"
                  >
                    إنشاء حساب
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>تسجيل الدخول</span>
            </button>
          </form>
        )}

        {/* =====================================================
            TAB 2: إنشاء حساب (بيانات العميل كاملة + إرسال OTP لتأكيد البريد)
           ===================================================== */}
        {authTab === 'register' && (
          <form onSubmit={onSubmitRegister} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-fullname" className="block text-xs font-bold text-[#A6B5AA] mb-1.5">
                  الاسم الكامل (عربي أو إنجليزي) <span className="text-[#39A751]">*</span>
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: محمد بن عبدالله العتيبي"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none"
                />
              </div>

              <SaudiNationalIdInput
                id="reg-national-id"
                value={nationalId}
                onChange={setNationalId}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-email" className="block text-xs font-bold text-[#A6B5AA] mb-1.5">
                  البريد الإلكتروني (يتطلب تأكيد OTP) <span className="text-[#39A751]">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-email"
                    dir="ltr"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="member@example.sa"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none text-left"
                  />
                  <Mail className="w-4 h-4 text-[#A6B5AA] absolute right-3.5 top-3 pointer-events-none" />
                </div>
              </div>

              <SaudiPhoneInput
                id="reg-saudi-phone"
                value={phoneLocal}
                onChange={(local) => setPhoneLocal(local)}
              />
            </div>

            <BirthDateInput
              calendarType={calendarType}
              value={birthDateOriginal}
              onChange={(cal, formatted) => {
                setCalendarType(cal);
                setBirthDateOriginal(formatted);
              }}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-password" className="block text-xs font-bold text-[#A6B5AA] mb-1.5">
                  كلمة المرور (8+ خانات أحرف وأرقام) <span className="text-[#39A751]">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    dir="ltr"
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none text-left"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute right-3 top-2.5 text-[#A6B5AA] hover:text-white"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-confirm-password" className="block text-xs font-bold text-[#A6B5AA] mb-1.5">
                  تأكيد كلمة المرور <span className="text-[#39A751]">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm-password"
                    dir="ltr"
                    type={showPass ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none text-left"
                  />
                  <Lock className="w-4 h-4 text-[#A6B5AA] absolute right-3.5 top-3 pointer-events-none" />
                </div>
              </div>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-300">
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                className="w-full md:w-auto px-6 py-3 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>إنشاء الحساب وإرسال رمز التحقق OTP للبريد</span>
              </button>
            </div>
          </form>
        )}

        {/* =====================================================
            TAB 3: تأكيد البريد / تفعيل الحساب
           ===================================================== */}
        {authTab === 'otp' && (
          <form onSubmit={onSubmitOtp} className="mt-5 space-y-4">
            {/* Dispatched Email Preview Box for Testing OTP Without Bypassing Security */}
            {latestEmailForOtp && (
              <div className="p-4 rounded-2xl bg-[#18261C] border border-[#39A751]/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#39A751] flex items-center gap-1.5">
                    <Mail className="w-4 h-4" />
                    <span>رمز التحقق المرسل للبريد الإلكتروني المسجل</span>
                  </span>
                  <span className="text-[11px] text-[#A6B5AA] tabular-nums">
                    إلى: {latestEmailForOtp.toEmail}
                  </span>
                </div>
                <p className="text-xs text-white leading-relaxed">{latestEmailForOtp.bodyText}</p>
                {latestEmailForOtp.otpCodePreviewForSandbox && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-[#A6B5AA]">
                      رمز التحقق المولد عشوائيًا (صالح 5 دقائق · 5 محاولات):
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpEmailInput(latestEmailForOtp.toEmail);
                        setOtpCodeInput(latestEmailForOtp.otpCodePreviewForSandbox!);
                        pushToast('info', 'تم نسخ رمز OTP إلى حقل التحقق');
                      }}
                      className="px-3 py-1 rounded-lg bg-[#39A751] text-[#0A0D0B] font-black text-xs tabular-nums flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>استخدام الرمز: {latestEmailForOtp.otpCodePreviewForSandbox}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div>
              <label htmlFor="otp-email-field" className="block text-xs font-bold text-[#A6B5AA] mb-1.5">
                البريد الإلكتروني المراد تأكيده وتفعيله <span className="text-[#39A751]">*</span>
              </label>
              <input
                id="otp-email-field"
                dir="ltr"
                type="email"
                required
                value={pendingOtpEmail || otpEmailInput}
                onChange={(e) => {
                  setPendingOtpEmail(null);
                  setOtpEmailInput(e.target.value);
                  setFormError(null);
                }}
                placeholder="member@example.sa"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-sm text-left"
              />
            </div>

            <div>
              <label htmlFor="otp-code-field" className="block text-xs font-bold text-[#A6B5AA] mb-1.5">
                رمز التحقق OTP (6 أرقام) <span className="text-[#39A751]">*</span>
              </label>
              <input
                id="otp-code-field"
                dir="ltr"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpCodeInput}
                onChange={(e) => setOtpCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full px-4 py-3 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-xl font-black tracking-[0.4em] text-center tabular-nums"
              />
            </div>

            {needsPasswordSetup && (
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] space-y-3">
                <div className="text-xs font-bold text-[#39A751]">
                  تعيين كلمة المرور الخاصة بك (للحساب المسجل من لوحة التحكم)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    dir="ltr"
                    type="password"
                    placeholder="كلمة المرور الجديدة (8+ خانات)"
                    value={setupNewPassword}
                    onChange={(e) => setSetupNewPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-xs"
                  />
                  <input
                    dir="ltr"
                    type="password"
                    placeholder="تأكيد كلمة المرور الجديدة"
                    value={setupConfirmPassword}
                    onChange={(e) => setSetupConfirmPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-xs"
                  />
                </div>
              </div>
            )}

            {formError && (
              <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 flex flex-wrap items-center justify-between gap-3">
                <span className="font-bold">{formError}</span>
                {formError.includes('انشاء حساب') && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setEmail(effectiveOtpEmail);
                      setAuthTab('register');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#39A751] text-[#0A0D0B] font-extrabold whitespace-nowrap"
                  >
                    إنشاء حساب الآن
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={async () => {
                  setFormError(null);
                  const targetMail = (pendingOtpEmail || otpEmailInput).trim().toLowerCase();
                  if (!targetMail) {
                    setFormError('يرجى إدخال البريد الإلكتروني أولاً');
                    return;
                  }
                  const res = await handleResendOtp(targetMail);
                  if (!res.ok) {
                    setFormError(
                      res.error || 'لا يوجد بيانات للتفعيل الرجاء انشاء حساب لتتمكن من تسجيل الدخول'
                    );
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-[#202A23] hover:bg-[#334238] text-xs font-bold text-white flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#39A751]" />
                <span>إعادة إرسال الرمز</span>
              </button>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-sm flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>تأكيد البريد وتفعيل الحساب</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
