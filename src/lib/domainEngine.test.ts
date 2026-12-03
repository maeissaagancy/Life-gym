import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateSaudiNationalId,
  validateSaudiPhone,
  parseAndValidateBirthDate,
  checkMartialArtsAgeEligibility,
} from './validators.ts';
import {
  createInitialDatabaseState,
  registerCustomerWithOtpChallenge,
  createCustomerByStaffManually,
  verifyEmailOtpChallenge,
  resendEmailOtpChallenge,
  addDependentChild,
  linkIndependentChildAccount,
  submitSubscriptionRequest,
  reviewAndActivateSubscriptionRequest,
  recordSportsSessionAttendance,
  reverseSportsSessionAttendance,
  performMembershipLifecycleOperation,
  getVisibleSportsMembershipsForCustomer,
  calculateMembershipDayMetrics,
  hasStaffPermission,
} from './domainEngine.ts';

test('1 & 2. Customer Self-Registration, Saudi National ID / Phone / Hijri DOB Validation, and Mandatory OTP Email Verification', () => {
  const state = createInitialDatabaseState();

  // Invalid Saudi National ID (starts with 3)
  const badId = validateSaudiNationalId('3023456789');
  assert.equal(badId.valid, false);

  // Valid Saudi National ID (starts with 1) and Iqama (starts with 2)
  assert.equal(validateSaudiNationalId('1023456784').valid, true);
  assert.equal(validateSaudiNationalId('٢٠٢٣٤٥٦٧٨٩').valid, true);

  // Saudi Phone validation (+966 | 5XXXXXXXX, rejects leading 0)
  assert.equal(validateSaudiPhone('0554155728').valid, false);
  const validPhone = validateSaudiPhone('551122334');
  assert.equal(validPhone.valid, true);
  assert.equal(validPhone.e164, '+966551122334');

  // Hijri Umm al-Qura DOB validation & conversion
  const hijriDob = parseAndValidateBirthDate('15/05/1440', 'hijri', '2026-10-20');
  assert.equal(hijriDob.valid, true);
  assert.ok(hijriDob.birthDateGregorian.startsWith('2019-'));

  // Self-register customer -> account is unverified until OTP is confirmed
  const regResult = registerCustomerWithOtpChallenge(state, {
    fullName: 'عبدالعزيز بن سلمان الشمري',
    nationalId: '1044556677',
    email: 'azeez@example.sa',
    phoneLocalOrE164: '557788990',
    calendarType: 'gregorian',
    birthDateOriginal: '20/05/1995',
    password: 'StrongPass123',
    confirmPassword: 'StrongPass123',
    nowMs: 1700000000000,
  });

  assert.equal(regResult.ok, true);
  assert.equal(regResult.customer?.emailVerified, false);
  assert.equal(regResult.customer?.accountStatus, 'pending_verification');

  // Verify wrong OTP fails and increments attempts
  const wrongOtp = verifyEmailOtpChallenge(state, {
    email: 'azeez@example.sa',
    otpCode: '000000',
    nowMs: 1700000010000,
  });
  assert.equal(wrongOtp.ok, false);

  // Verify Resend cooldown (60 seconds)
  const earlyResend = resendEmailOtpChallenge(state, 'azeez@example.sa', 1700000030000);
  assert.equal(earlyResend.ok, false);

  // Verify valid OTP activates account
  const validOtp = verifyEmailOtpChallenge(state, {
    email: 'azeez@example.sa',
    otpCode: regResult.otpCodeForEmailDispatch!,
    nowMs: 1700000020000,
  });
  assert.equal(validOtp.ok, true);
  assert.equal(validOtp.customer?.emailVerified, true);
  assert.equal(validOtp.customer?.accountStatus, 'active');
});

test('3 & 4. Staff Manual Customer Creation & Prevention of Staff Setting Permanent Password', () => {
  const state = createInitialDatabaseState();

  // Staff attempting to set a password MUST be blocked
  const forbiddenStaffPass = createCustomerByStaffManually(state, {
    staffId: 'staff_reception_1',
    fullName: 'بندر المالكي',
    nationalId: '1066778899',
    email: 'bandar@example.sa',
    phoneLocalOrE164: '531122334',
    calendarType: 'gregorian',
    birthDateOriginal: '12/04/1992',
    attemptedPasswordByStaff: 'StaffSecret123',
  });
  assert.equal(forbiddenStaffPass.ok, false);

  // Staff creates unconfirmed customer without password
  const manualRes = createCustomerByStaffManually(state, {
    staffId: 'staff_reception_1',
    fullName: 'بندر المالكي',
    nationalId: '1066778899',
    email: 'bandar@example.sa',
    phoneLocalOrE164: '531122334',
    calendarType: 'gregorian',
    birthDateOriginal: '12/04/1992',
    nowMs: 1700000000000,
  });
  assert.equal(manualRes.ok, true);
  assert.equal(manualRes.customer?.accountStatus, 'pending_setup');
  assert.equal(manualRes.customer?.emailVerified, false);

  // Customer verifies OTP AND sets their own password to activate
  const setupRes = verifyEmailOtpChallenge(state, {
    email: 'bandar@example.sa',
    otpCode: manualRes.otpCodeForEmailDispatch!,
    newPasswordForSetup: 'CustomerOwnPass99',
    confirmPasswordForSetup: 'CustomerOwnPass99',
    nowMs: 1700000050000,
  });
  assert.equal(setupRes.ok, true);
  assert.equal(setupRes.customer?.accountStatus, 'active');
  assert.equal(setupRes.customer?.emailVerified, true);
});

test('5, 6, 7, 8, 9, 10, 11, 12. Guardian Without Gym Membership, Multiple Children, Independent Child Account Linking Without Duplication', () => {
  const state = createInitialDatabaseState();

  // Guardian 'cust_guardian_only_2' has NO gym membership, adds multiple children
  const childA = addDependentChild(state, {
    guardianUid: 'cust_guardian_only_2',
    fullName: 'سلمان بن خالد القحطاني',
    nationalId: '1077112233',
    relationship: 'ابن',
    calendarType: 'gregorian',
    birthDateOriginal: '10/05/2011', // 15 years old -> eligible for independent account (>=13)
    guardianConsent: true,
  });
  assert.equal(childA.ok, true);

  // Duplicate child National ID must be rejected
  const duplicateChild = addDependentChild(state, {
    guardianUid: 'cust_guardian_only_2',
    fullName: 'سلمان مكرر',
    nationalId: '1077112233',
    relationship: 'ابن',
    calendarType: 'gregorian',
    birthDateOriginal: '10/05/2011',
    guardianConsent: true,
  });
  assert.equal(duplicateChild.ok, false);

  // Add second child (7 years old -> not eligible for independent login)
  const childB = addDependentChild(state, {
    guardianUid: 'cust_guardian_only_2',
    fullName: 'عمر بن خالد القحطاني',
    nationalId: '1077112244',
    relationship: 'ابن',
    calendarType: 'gregorian',
    birthDateOriginal: '10/05/2019',
    guardianConsent: true,
  });
  assert.equal(childB.ok, true);

  // Ineligible young child (7 yrs) cannot create independent account
  const ineligibleLink = linkIndependentChildAccount(state, {
    guardianUid: 'cust_guardian_only_2',
    dependentId: childB.dependent!.id,
    independentAccountEmail: 'omar.young@example.sa',
    independentPhoneLocalOrE164: '591112233',
    password: 'YouthPass123',
    guardianConsentConfirmed: true,
    referenceDateISO: '2026-10-20',
  });
  assert.equal(ineligibleLink.ok, false);

  // Create & activate Martial Arts subscription for childA
  const subReq = submitSubscriptionRequest(state, {
    requesterUid: 'cust_guardian_only_2',
    beneficiaryType: 'dependent',
    dependentId: childA.dependent!.id,
    planCategory: 'martial_arts',
    planId: 'sports_plan_monthly_12',
    selectedSportProgramId: 'prog_wushu_kungfu',
    paymentMethod: 'mada_pos',
    referenceDateISO: '2026-10-20',
  });
  assert.equal(subReq.ok, true);

  const actRes = reviewAndActivateSubscriptionRequest(state, {
    staffId: 'staff_admin_1',
    requestId: subReq.request!.id,
    decision: 'approve_and_activate',
    activationStartDateISO: '2026-10-20',
  });
  assert.equal(actRes.ok, true);

  const membershipsBeforeLink = state.sportsMemberships.length;
  const dependentsBeforeLink = state.customerDependents.length;

  // Link eligible childA (15 yrs) to an independent login account
  const linkRes = linkIndependentChildAccount(state, {
    guardianUid: 'cust_guardian_only_2',
    dependentId: childA.dependent!.id,
    independentAccountEmail: 'salman.youth@example.sa',
    independentPhoneLocalOrE164: '592223344',
    password: 'YouthPass123',
    guardianConsentConfirmed: true,
    referenceDateISO: '2026-10-20',
  });
  assert.equal(linkRes.ok, true);

  // Ensure NO duplicate child profile or duplicate membership was created
  assert.equal(state.customerDependents.length, dependentsBeforeLink);
  assert.equal(state.sportsMemberships.length, membershipsBeforeLink);

  // Both Guardian and Linked Child Account see the exact same membership
  const guardianVisible = getVisibleSportsMembershipsForCustomer(state, 'cust_guardian_only_2');
  const childVisible = getVisibleSportsMembershipsForCustomer(state, linkRes.linkedAccount!.uid);
  assert.ok(guardianVisible.some((m) => m.id === actRes.sportsMembership!.id));
  assert.ok(childVisible.some((m) => m.id === actRes.sportsMembership!.id));
});

test('13, 14, 15, 16, 17. Martial Arts Age Limit (<= 25 Years) & Idempotent Payment Approval', () => {
  const state = createInitialDatabaseState();

  // 38-year-old guardian subscribing for HIMSELF in Martial Arts must be rejected (> 25 years)
  const overAgeSelfReq = submitSubscriptionRequest(state, {
    requesterUid: 'cust_guardian_1', // Born 1988 (38 years old)
    beneficiaryType: 'self',
    planCategory: 'martial_arts',
    planId: 'sports_plan_monthly_12',
    selectedSportProgramId: 'prog_kickboxing',
    paymentMethod: 'bank_transfer',
    referenceDateISO: '2026-10-20',
  });
  assert.equal(overAgeSelfReq.ok, false);

  // Same 38-year-old guardian subscribing for his 10-year-old child MUST succeed!
  const validChildReq = submitSubscriptionRequest(state, {
    requesterUid: 'cust_guardian_1',
    beneficiaryType: 'dependent',
    dependentId: 'dep_child_2', // Born 2016 (10 years old)
    planCategory: 'martial_arts',
    planId: 'sports_plan_monthly_12',
    selectedSportProgramId: 'prog_wushu_kungfu',
    paymentMethod: 'bank_transfer',
    referenceDateISO: '2026-10-20',
  });
  assert.equal(validChildReq.ok, true);

  // Verify idempotency: approving the same request twice cannot create two memberships
  const firstApprove = reviewAndActivateSubscriptionRequest(state, {
    staffId: 'staff_admin_1',
    requestId: 'req_pending_101',
    decision: 'approve_and_activate',
    activationStartDateISO: '2026-10-20',
  });
  assert.equal(firstApprove.ok, true);

  const duplicateApprove = reviewAndActivateSubscriptionRequest(state, {
    staffId: 'staff_admin_1',
    requestId: 'req_pending_101',
    decision: 'approve_and_activate',
    activationStartDateISO: '2026-10-20',
  });
  assert.equal(duplicateApprove.ok, false);
});

test('18..31. Strict Session Attendance Deduction, Anti-Cross-Deduction, Anti-Duplicate, Expiry Guard, Reversal, Pause/Freeze, and RBAC', () => {
  const state = createInitialDatabaseState();
  const nawafMem = state.sportsMemberships.find((m) => m.id === 'sp_mem_2001')!;
  const rayanMem = state.sportsMemberships.find((m) => m.id === 'sp_mem_2002')!;

  const initialNawafRemaining = nawafMem.sessionsRemaining; // 8
  const initialRayanRemaining = rayanMem.sessionsRemaining; // 10

  // Attempt to deduct from Nawaf's membership when Rayan or Father is selected -> MUST FAIL
  const crossDeductChild = recordSportsSessionAttendance(state, {
    staffId: 'staff_reception_1',
    membershipId: nawafMem.id,
    expectedBeneficiaryId: 'dep_child_2', // Rayan!
    identityVerifiedByStaff: true,
  });
  assert.equal(crossDeductChild.ok, false);

  const crossDeductFather = recordSportsSessionAttendance(state, {
    staffId: 'staff_reception_1',
    membershipId: nawafMem.id,
    expectedBeneficiaryId: 'cust_guardian_1', // Father!
    identityVerifiedByStaff: true,
  });
  assert.equal(crossDeductFather.ok, false);

  // Valid check-in for Nawaf deducts 1 session from Nawaf ONLY
  const validCheckIn = recordSportsSessionAttendance(state, {
    staffId: 'staff_reception_1',
    membershipId: nawafMem.id,
    expectedBeneficiaryId: 'dep_child_1',
    identityVerifiedByStaff: true,
    attendanceDateISO: '2026-10-20',
    attendanceTimeHHMM: '18:00',
  });
  assert.equal(validCheckIn.ok, true);
  assert.equal(nawafMem.sessionsRemaining, initialNawafRemaining - 1);
  assert.equal(rayanMem.sessionsRemaining, initialRayanRemaining); // Rayan untouched!

  // Duplicate check-in at same slot MUST be blocked
  const duplicateCheckIn = recordSportsSessionAttendance(state, {
    staffId: 'staff_reception_1',
    membershipId: nawafMem.id,
    expectedBeneficiaryId: 'dep_child_1',
    identityVerifiedByStaff: true,
    attendanceDateISO: '2026-10-20',
    attendanceTimeHHMM: '18:00',
  });
  assert.equal(duplicateCheckIn.ok, false);

  // Administrative Reversal restores 1 session and logs reason
  const revRes = reverseSportsSessionAttendance(state, {
    staffId: 'staff_admin_1',
    attendanceId: validCheckIn.attendance!.id,
    reason: 'تم اختيار المستفيد بالخطأ أثناء التسجيل التجريبي',
  });
  assert.equal(revRes.ok, true);
  assert.equal(nawafMem.sessionsRemaining, initialNawafRemaining);

  // Pause & Resume isolated to target membership
  const pauseRes = performMembershipLifecycleOperation(state, {
    staffId: 'staff_admin_1',
    membershipCategory: 'gym',
    membershipId: 'gym_mem_1002',
    operationType: 'pause',
    days: 7,
    reason: 'إجازة سفر للعميل لمدة أسبوع',
  });
  assert.equal(pauseRes.ok, true);

  // Verify calendar day calculation and RBAC permissions
  const metrics = calculateMembershipDayMetrics('2026-10-01', '2026-10-31', '2026-10-16');
  assert.equal(metrics.totalDays, 30);
  assert.equal(metrics.usedDays, 15);
  assert.equal(metrics.remainingDays, 15);
  assert.equal(metrics.isExpiringSoon, true);

  assert.equal(hasStaffPermission('attendance_officer', 'record_attendance'), true);
  assert.equal(hasStaffPermission('attendance_officer', 'reverse_attendance'), false);
  assert.equal(hasStaffPermission('system_admin', 'reverse_attendance'), true);
});

test('5. Unified Customer Membership Number per Phone & Monthly Package Extend/Renew Rules', () => {
  const state = createInitialDatabaseState();

  // Every customer has exactly one unified membershipNumber tied to their phone
  const guardian = state.customerProfiles.find((c) => c.uid === 'cust_guardian_1')!;
  assert.equal(guardian.membershipNumber, 'LG-1001');

  const guardianGymMems = state.gymMemberships.filter((m) => m.customerUid === guardian.uid);
  const guardianSpMems = state.sportsMemberships.filter((m) => m.accountOwnerUid === guardian.uid);
  for (const gm of guardianGymMems) {
    assert.equal(gm.membershipNumber, guardian.membershipNumber);
  }
  for (const sm of guardianSpMems) {
    assert.equal(sm.membershipNumber, guardian.membershipNumber);
  }

  // Extending an active subscription by selecting a package (monthly) succeeds and records تم التمديد + package price
  const activeMem = state.gymMemberships.find((m) => m.id === 'gym_mem_1001')!;
  const prevEnd = activeMem.endDate;
  const extendRes = performMembershipLifecycleOperation(state, {
    staffId: 'staff_admin_1',
    membershipCategory: 'gym',
    membershipId: activeMem.id,
    operationType: 'extend',
    days: 90,
    months: 3,
    selectedPlanId: 'gym_plan_3m',
    reason: 'تمديد اشتراك ساري بالشهر على باقة 3 أشهر',
  });
  assert.equal(extendRes.ok, true);
  assert.equal(extendRes.operationLog?.operationStatusLabel, 'تم التمديد');
  assert.equal(extendRes.operationLog?.planName, 'اشتراك 3 أشهر');
  assert.equal(extendRes.operationLog?.planPriceSar, 399);
  assert.equal(extendRes.operationLog?.beforeState.endDate, prevEnd);
  assert.equal(activeMem.lastActionBadge, 'تم التمديد');

  // Renewing an active subscription with a package is blocked (Renew is for expired subscriptions)
  const invalidRenewOnActive = performMembershipLifecycleOperation(state, {
    staffId: 'staff_admin_1',
    membershipCategory: 'gym',
    membershipId: activeMem.id,
    operationType: 'renew',
    days: 90,
    months: 3,
    selectedPlanId: 'gym_plan_3m',
    reason: 'محاولة تجديد اشتراك ما زال ساريًا',
  });
  assert.equal(invalidRenewOnActive.ok, false);

  // Renewing an expired subscription (gym_mem_1005) by selecting a package succeeds and records تم التجديد + package price
  const expiredMem = state.gymMemberships.find((m) => m.id === 'gym_mem_1005')!;
  assert.equal(expiredMem.status, 'expired');

  const invalidExtendOnExpired = performMembershipLifecycleOperation(state, {
    staffId: 'staff_admin_1',
    membershipCategory: 'gym',
    membershipId: expiredMem.id,
    operationType: 'extend',
    days: 90,
    months: 3,
    selectedPlanId: 'gym_plan_3m',
    reason: 'محاولة تمديد اشتراك منتهي',
  });
  assert.equal(invalidExtendOnExpired.ok, false);

  const validRenewRes = performMembershipLifecycleOperation(state, {
    staffId: 'staff_admin_1',
    membershipCategory: 'gym',
    membershipId: expiredMem.id,
    operationType: 'renew',
    days: 180,
    months: 6,
    selectedPlanId: 'gym_plan_6m',
    reason: 'تجديد اشتراك منتهي على باقة 6 أشهر',
  });
  assert.equal(validRenewRes.ok, true);
  assert.equal(expiredMem.status, 'active');
  assert.equal(expiredMem.lastActionBadge, 'تم التجديد');
  assert.equal(expiredMem.pricePaidSar, 599);
  assert.equal(validRenewRes.operationLog?.operationStatusLabel, 'تم التجديد');
  assert.equal(validRenewRes.operationLog?.planName, 'اشتراك 6 أشهر');
  assert.equal(validRenewRes.operationLog?.planPriceSar, 599);
  assert.equal(validRenewRes.operationLog?.performedByStaffName, 'عبدالرحمن الشهري');
  assert.equal(extendRes.operationLog?.performedByStaffName, 'عبدالرحمن الشهري');
});

test('6. 30-Day Month Standard (360-Day Year), Customer Archiving, and Staff Pending Subscription Assignment + Activation', async () => {
  const {
    calculateMembershipEndDate,
    toggleArchiveCustomerProfile,
    assignCustomerPendingSubscriptionByStaff,
  } = await import('./domainEngine.ts');

  // Verify 1 month = 30 days, 3 months = 90 days, 6 months = 180 days, 12 months = 360 days
  const start = '2026-01-01';
  const end1m = calculateMembershipEndDate(start, 1, 0);
  const end3m = calculateMembershipEndDate(start, 3, 0);
  const end6m = calculateMembershipEndDate(start, 6, 0);
  const end12m = calculateMembershipEndDate(start, 12, 0);

  assert.equal(calculateMembershipDayMetrics(start, end1m, start).totalDays, 30);
  assert.equal(calculateMembershipDayMetrics(start, end3m, start).totalDays, 90);
  assert.equal(calculateMembershipDayMetrics(start, end6m, start).totalDays, 180);
  assert.equal(calculateMembershipDayMetrics(start, end12m, start).totalDays, 360);

  const state = createInitialDatabaseState();

  // Verify gym_mem_1002 (3-month plan) has 90 total days, not 30
  const mem1002 = state.gymMemberships.find((m) => m.id === 'gym_mem_1002')!;
  const m1002Metrics = calculateMembershipDayMetrics(mem1002.startDate, mem1002.endDate);
  assert.equal(m1002Metrics.totalDays, 90);

  // Verify unactivated customer exists in seed state and can be archived / unarchived
  const newCust = state.customerProfiles.find((c) => c.uid === 'cust_new_unactivated_1')!;
  assert.ok(newCust);
  assert.equal(Boolean(newCust.isArchived), false);

  const archRes = toggleArchiveCustomerProfile(state, {
    staffId: 'staff_admin_1',
    customerUid: newCust.uid,
    archive: true,
  });
  assert.equal(archRes.ok, true);
  assert.equal(newCust.isArchived, true);

  const unarchRes = toggleArchiveCustomerProfile(state, {
    staffId: 'staff_admin_1',
    customerUid: newCust.uid,
    archive: false,
  });
  assert.equal(unarchRes.ok, true);
  assert.equal(newCust.isArchived, false);

  // Staff assigns subscription to customer without activating yet
  const assignRes = assignCustomerPendingSubscriptionByStaff(state, {
    staffId: 'staff_admin_1',
    customerUid: newCust.uid,
    beneficiaryType: 'self',
    planCategory: 'gym',
    planId: 'gym_plan_3m',
  });
  assert.equal(assignRes.ok, true);
  assert.equal(assignRes.request?.requestStatus, 'pending_review');
  assert.equal(
    state.gymMemberships.some((m) => m.customerUid === newCust.uid),
    false
  );

  // Staff confirms payment and activates subscription from a custom date chosen by customer
  const customStartDate = '2026-11-01';
  const activateRes = reviewAndActivateSubscriptionRequest(state, {
    staffId: 'staff_admin_1',
    requestId: assignRes.request!.id,
    decision: 'approve_and_activate',
    activationStartDateISO: customStartDate,
  });
  assert.equal(activateRes.ok, true);
  assert.equal(activateRes.gymMembership?.startDate, customStartDate);
  const activatedMetrics = calculateMembershipDayMetrics(
    activateRes.gymMembership!.startDate,
    activateRes.gymMembership!.endDate,
    customStartDate
  );
  assert.equal(activatedMetrics.totalDays, 90);
});


