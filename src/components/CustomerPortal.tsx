import { GymEntryCard } from './GymEntryCard.tsx';
import React, { useState } from 'react';
import { useLifeGym } from '../context/LifeGymContext.tsx';
import {
  LifeGymLogo,
  CircularMetricGauge,
  LifeGymSelect,
  UnifiedSubscriptionTimelineBar,
} from './BrandVisuals.tsx';
import {
  SaudiNationalIdInput,
  SaudiPhoneInput,
  BirthDateInput,
} from './SaudiInputs.tsx';
import {
  calculateMembershipDayMetrics,
  getVisibleSportsMembershipsForCustomer,
  type CustomerDependent,
} from '../lib/domainEngine.ts';
import { calculateExactAgeYears, type CalendarType } from '../lib/validators.ts';
import {
  Home,
  User,
  Dumbbell,
  Shield,
  Users,
  FileText,
  CalendarCheck,
  Bell,
  Settings,
  Plus,
  RefreshCw,
  Link2,
  ArrowRight,
  LayoutDashboard,
  CheckCircle2,
  Clock,
  Smartphone,
  IdCard,
  Menu,
  X,
  ChevronDown,
  LogOut,
} from 'lucide-react';

type PortalTab =
  | 'overview'
  | 'profile'
  | 'gym'
  | 'martial_arts'
  | 'children'
  | 'requests'
  | 'attendance'
  | 'notifications'
  | 'settings';

export const CustomerPortal: React.FC = () => {
  const {
    state,
    activeCustomer,
    setViewMode,
    setSubscriptionModalPlan,
    handleAddDependent,
    handleLinkIndependentChild,
    handleLogout,
  } = useLifeGym();

  const [activeTab, setActiveTab] = useState<PortalTab>('overview');

  // Add Child Modal state
  const [showAddChildModal, setShowAddChildModal] = useState(false);
  const [childFullName, setChildFullName] = useState('');
  const [childNationalId, setChildNationalId] = useState('');
  const [childRelation, setChildRelation] = useState<CustomerDependent['relationship']>('ابن');
  const [childCalType, setChildCalType] = useState<CalendarType>('gregorian');
  const [childDob, setChildDob] = useState('15/06/2014');
  const [childConsent, setChildConsent] = useState(true);
  const [childFormErr, setChildFormErr] = useState<string | null>(null);

  // Link Independent Child Account Modal state
  const [linkingChild, setLinkingChild] = useState<CustomerDependent | null>(null);
  const [linkEmail, setLinkEmail] = useState('');
  const [linkPhone, setLinkPhone] = useState('');
  const [linkPassword, setLinkPassword] = useState('');
  const [linkConsent, setLinkConsent] = useState(true);
  const [linkErr, setLinkErr] = useState<string | null>(null);

  if (!activeCustomer) return null;

  const myGymMemberships = state.gymMemberships.filter(
    (m) => m.customerUid === activeCustomer.uid || m.beneficiaryId === activeCustomer.uid
  );
  const mySportsMemberships = getVisibleSportsMembershipsForCustomer(state, activeCustomer.uid);
  const myChildren = state.customerDependents.filter(
    (d) => d.guardianUid === activeCustomer.uid
  );
  const linkedParentRecord = state.customerDependents.find(
    (d) => d.linkedAccountUid === activeCustomer.uid
  );

  const myRequests = state.subscriptionRequests.filter(
    (r) => r.requesterUid === activeCustomer.uid || r.beneficiaryId === activeCustomer.uid
  );

  const visibleMembershipIds = new Set(mySportsMemberships.map((m) => m.id));
  const myAttendanceLogs = state.sportsAttendance.filter((a) =>
    visibleMembershipIds.has(a.membershipId)
  );

  const myNotifications = state.notifications.filter(
    (n) => n.recipientUid === activeCustomer.uid
  );

  const navItems: { id: PortalTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'الرئيسية', icon: <Home className="w-5 h-5 shrink-0" /> },
    { id: 'profile', label: 'بياناتي', icon: <User className="w-5 h-5 shrink-0" /> },
    {
      id: 'gym',
      label: 'اشتراكات الجيم',
      icon: <Dumbbell className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'martial_arts',
      label: 'اشتراكات الألعاب القتالية',
      icon: <Shield className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'children',
      label: 'أطفالي',
      icon: <Users className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'requests',
      label: 'طلبات الاشتراك',
      icon: <FileText className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'attendance',
      label: 'سجل الحضور',
      icon: <CalendarCheck className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'notifications',
      label: 'الإشعارات',
      icon: <Bell className="w-5 h-5 shrink-0" />,
    },
    { id: 'settings', label: 'الإعدادات', icon: <Settings className="w-5 h-5 shrink-0" /> },
  ];

  const [pendingChildSubNationalId, setPendingChildSubNationalId] = useState<string | null>(null);

  React.useEffect(() => {
    if (!pendingChildSubNationalId) return;
    const newlyAdded = myChildren.find((c) => c.nationalId === pendingChildSubNationalId);
    if (newlyAdded) {
      setPendingChildSubNationalId(null);
      setSubscriptionModalPlan({
        category: 'martial_arts',
        planId: state.sportsPlans[0]?.id || 'sport_plan_1m',
        preselectedBeneficiaryId: newlyAdded.id,
      });
    }
  }, [myChildren, pendingChildSubNationalId, setSubscriptionModalPlan, state.sportsPlans]);

  const onAddChildSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChildFormErr(null);
    const cleanNatId = childNationalId.trim();
    const res = await handleAddDependent({
      guardianUid: activeCustomer.uid,
      fullName: childFullName,
      nationalId: cleanNatId,
      relationship: childRelation,
      calendarType: childCalType,
      birthDateOriginal: childDob,
      guardianConsent: childConsent,
    });
    if (!res.ok) {
      setChildFormErr(res.error || 'تعذر إضافة الطفل');
      return;
    }
    setChildFullName('');
    setChildNationalId('');
    setShowAddChildModal(false);
    setPendingChildSubNationalId(cleanNatId);
  };

  const onLinkChildSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkingChild) return;
    setLinkErr(null);
    const res = await handleLinkIndependentChild({
      guardianUid: activeCustomer.uid,
      dependentId: linkingChild.id,
      independentAccountEmail: linkEmail,
      independentPhoneLocalOrE164: linkPhone,
      password: linkPassword,
      guardianConsentConfirmed: linkConsent,
    });
    if (!res.ok) {
      setLinkErr(res.error || 'تعذر ربط الحساب المستقل');
      return;
    }
    setLinkingChild(null);
    setLinkEmail('');
    setLinkPhone('');
    setLinkPassword('');
  };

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

  const currentActivePortalNav =
    navItems.find((n) => n.id === activeTab) || navItems[0];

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
                الصفحة الشخصية · {activeCustomer.fullName}
              </div>
              <div className="text-xs sm:text-sm font-black text-white truncate flex items-center gap-1.5">
                <span className="text-[#39A751] shrink-0">{currentActivePortalNav.icon}</span>
                <span className="truncate">{currentActivePortalNav.label}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="فتح أو إغلاق القائمة المنسدلة للصفحة الشخصية"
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
            <div className="p-3 rounded-2xl bg-[#18261C] border border-[#334238] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] text-[#39A751] font-bold">الصفحة الشخصية</div>
                <div className="text-xs font-black text-white truncate">{activeCustomer.fullName}</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-[#334238]">
                <div className="p-2 rounded-xl bg-[#202A23] border border-[#334238]/80 space-y-0.5">
                  <div className="text-[10px] font-bold text-[#A6B5AA]">رقم الجوال</div>
                  <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums">
                    <Smartphone className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                    <span dir="ltr">{activeCustomer.phone}</span>
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-[#202A23] border border-[#334238]/80 space-y-0.5">
                  <div className="text-[10px] font-bold text-[#A6B5AA]">رقم الإقامة</div>
                  <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums">
                    <IdCard className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                    <span dir="ltr">{activeCustomer.nationalId}</span>
                  </div>
                </div>
              </div>
            </div>

            <nav aria-label="القائمة المنسدلة للصفحة الشخصية" className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2.5 transition-colors ${
                      isActive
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

            <div className="pt-3 border-t border-[#334238] grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setViewMode('public');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#202A23] hover:bg-[#334238] text-xs font-bold text-white flex items-center justify-center gap-2"
              >
                <ArrowRight className="w-4 h-4 text-[#39A751]" />
                <span>العودة للموقع العام</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-red-950/50 hover:bg-red-900/60 border border-red-500/40 text-xs font-bold text-red-200 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4 text-red-400" />
                <span>تسجيل الخروج</span>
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

        {/* Customer Info Card (Shown when expanded) */}
        {isSidebarExpanded && (
          <div className="mt-2 p-2.5 rounded-2xl bg-[#18261C] border border-[#334238] space-y-2 shrink-0">
            <div>
              <div className="text-[11px] text-[#39A751] font-bold">الصفحة الشخصية</div>
              <div className="text-sm font-black text-white mt-0.5 truncate">
                {activeCustomer.fullName}
              </div>
            </div>
            <div className="pt-2 border-t border-[#334238] space-y-1.5">
              <div className="p-2 rounded-xl bg-[#202A23] border border-[#334238]/80 space-y-0.5">
                <div className="text-[10px] font-bold text-[#A6B5AA]">رقم الجوال</div>
                <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums">
                  <Smartphone className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                  <span dir="ltr">{activeCustomer.phone}</span>
                </div>
              </div>
              <div className="p-2 rounded-xl bg-[#202A23] border border-[#334238]/80 space-y-0.5">
                <div className="text-[10px] font-bold text-[#A6B5AA]">رقم الإقامة</div>
                <div className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums">
                  <IdCard className="w-3.5 h-3.5 text-[#39A751] shrink-0" />
                  <span dir="ltr">{activeCustomer.nationalId}</span>
                </div>
              </div>
            </div>
            {linkedParentRecord && (
              <div className="pt-2 border-t border-[#334238] text-[11px] text-[#39A751]">
                حساب شاب مستقل مرتبط بملف ولي الأمر
              </div>
            )}
          </div>
        )}

        {/* Internally Scrollable Navigation List (Hidden scrollbar when collapsed, mouse scroll active) */}
        <nav
          aria-label="قائمة الصفحة الشخصية"
          className={`${
            isSidebarExpanded ? 'lifegym-sidebar-scroll' : 'lifegym-sidebar-scroll-collapsed'
          } mt-2 space-y-1.5 py-0.5 px-0.5`}
          onScroll={() => setSidebarHoverTooltip(null)}
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsSidebarExpanded(false);
                  setSidebarHoverTooltip(null);
                }}
                onMouseEnter={(e) => updateSidebarTooltip(e, item.label)}
                onMouseLeave={() => setSidebarHoverTooltip(null)}
                className={
                  isSidebarExpanded
                    ? `w-full rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 p-1 border transition-all ${
                        isActive
                          ? 'bg-[#39A751] text-[#0A0D0B] border-[#39A751]'
                          : 'bg-[#18261C]/60 text-white border-[#39A751]/50 hover:bg-[#202A23] hover:border-[#39A751] hover:text-[#39A751]'
                      }`
                    : `w-11 h-11 mx-auto rounded-2xl flex items-center justify-center shrink-0 border transition-all ${
                        isActive
                          ? 'bg-[#39A751] text-[#0A0D0B] border-[#39A751]'
                          : 'bg-[#18261C] text-white border-[#39A751]/60 hover:border-[#39A751] hover:text-[#39A751]'
                      }`
                }
              >
                {isSidebarExpanded ? (
                  <>
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
                        isActive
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

        <div className="pt-2 mt-2 border-t border-[#334238] space-y-1.5 shrink-0">
          <button
            type="button"
            aria-label="العودة للموقع العام"
            onClick={() => {
              setSidebarHoverTooltip(null);
              setViewMode('public');
            }}
            onMouseEnter={(e) => updateSidebarTooltip(e, 'العودة للموقع العام')}
            onMouseLeave={() => setSidebarHoverTooltip(null)}
            className={
              isSidebarExpanded
                ? 'w-full py-2 px-3 rounded-2xl bg-[#18261C] border border-[#39A751]/60 hover:border-[#39A751] hover:bg-[#334238] text-xs font-bold text-white flex items-center justify-center gap-2 transition-all'
                : 'w-11 h-11 mx-auto rounded-2xl bg-[#18261C] border border-[#39A751]/60 hover:border-[#39A751] text-[#39A751] flex items-center justify-center transition-all'
            }
          >
            <ArrowRight className="w-5 h-5 text-[#39A751] shrink-0" />
            {isSidebarExpanded && <span className="whitespace-nowrap">العودة للموقع العام</span>}
          </button>
          <button
            type="button"
            aria-label="تسجيل الخروج"
            onClick={() => {
              setSidebarHoverTooltip(null);
              handleLogout();
            }}
            onMouseEnter={(e) => updateSidebarTooltip(e, 'تسجيل الخروج')}
            onMouseLeave={() => setSidebarHoverTooltip(null)}
            className={
              isSidebarExpanded
                ? 'w-full py-2 px-3 rounded-2xl bg-red-950/50 hover:bg-red-900/60 border border-red-500/40 text-xs font-bold text-red-200 flex items-center justify-center gap-2 transition-all'
                : 'w-11 h-11 mx-auto rounded-2xl bg-red-950/50 hover:bg-red-900/60 border border-red-500/40 text-red-300 flex items-center justify-center transition-all'
            }
          >
            <LogOut className="w-5 h-5 text-red-400 shrink-0" />
            {isSidebarExpanded && <span className="whitespace-nowrap">تسجيل الخروج</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area (Fixed Header + Dedicated Inner Scrollable Tab Area) */}
      <div className="flex-1 flex flex-col gap-3 sm:gap-4 min-w-0 min-h-0 h-full overflow-hidden">
        {/* Top Bar for الصفحة الشخصية (100% Fixed) */}
        <header className="shrink-0 rounded-3xl bg-[#1B251E] border border-[#334238] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-[#39A751]">الصفحة الشخصية</div>
            <h1 className="text-xl font-black text-white mt-0.5">
              {navItems.find((n) => n.id === activeTab)?.label} — {activeCustomer.fullName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('public')}
              className="px-4 py-2 rounded-xl bg-[#202A23] hover:bg-[#334238] border border-[#334238] text-xs font-bold text-white flex items-center gap-1.5"
            >
              <ArrowRight className="w-3.5 h-3.5 text-[#39A751]" />
              <span>الموقع العام</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-xl bg-red-950/50 hover:bg-red-900/60 border border-red-500/40 text-xs font-bold text-red-200 flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5 text-red-400" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </header>

        {/* Tab Views (Dedicated Inner Scrollable Container) */}
        <div className="lifegym-main-viewport-scroll space-y-4 pr-0.5 pb-2">
        {activeTab === 'overview' && (() => {
          const personalSportsSubs = mySportsMemberships.filter(
            (m) => m.beneficiaryId === activeCustomer.uid
          );
          const childrenIds = new Set(myChildren.map((c) => c.id));
          const childrenSportsSubs = mySportsMemberships.filter((m) =>
            childrenIds.has(m.beneficiaryId)
          );
          const hasAnyActiveOrRegisteredSub =
            myGymMemberships.length > 0 ||
            personalSportsSubs.length > 0 ||
            childrenSportsSubs.length > 0;
          const availableCombatNames = state.sportsPrograms.map((p) => p.nameAr).join(' — ');

          return (
            <div className="space-y-5">
              {/* If new account / no subscriptions at all */}
              {!hasAnyActiveOrRegisteredSub ? (
                <div className="p-8 rounded-3xl bg-[#1B251E] border border-[#39A751]/50 text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#18261C] border border-[#39A751]/50 flex items-center justify-center mx-auto text-[#39A751]">
                    <Dumbbell className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-xl font-black text-white">
                      لا يوجد اشتراكات حالياً — اطلب اشتراكك الآن
                    </h2>
                    <p className="text-xs text-[#A6B5AA] max-w-lg mx-auto">
                      اختر الباقة المناسبة لك من باقات اللياقة والحديد أو الألعاب القتالية وقدّم طلبك ليتم تفعيله من إدارة النادي.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSubscriptionModalPlan({
                        category: 'gym',
                        planId: state.gymPlans.find((p) => p.isPublished)?.id || state.gymPlans[0]?.id || 'gym_plan_3m',
                      })
                    }
                    className="px-6 py-3 rounded-2xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-sm inline-flex items-center gap-2 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>طلب اشتراك</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Customer's Own Subscriptions */}
                  {(myGymMemberships.length > 0 || personalSportsSubs.length > 0) && (
                    <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-black text-white">اشتراكاتي الفعالة</h2>
                          <p className="text-xs text-[#A6B5AA]">
                            بيانات اشتراكاتك الشخصية الفعالة في نادي لايف جيم
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSubscriptionModalPlan({
                              category: 'gym',
                              planId: state.gymPlans.find((p) => p.isPublished)?.id || state.gymPlans[0]?.id || 'gym_plan_3m',
                            })
                          }
                          className="px-4 py-2 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-extrabold flex items-center gap-1.5"
                        >
                          <Plus className="w-4 h-4" />
                          <span>طلب اشتراك</span>
                        </button>
                      </div>

                      <div className="space-y-4">
                        {myGymMemberships.map((mem) => {
                          const metrics = calculateMembershipDayMetrics(mem.startDate, mem.endDate);
                          return (
                            <div
                              key={mem.id}
                              className="p-5 rounded-2xl bg-[#202A23] border border-[#334238] space-y-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <span className="text-xs font-bold text-[#39A751] tabular-nums">
                                    عضوية الجيم · {mem.membershipNumber}
                                  </span>
                                  <h3 className="text-lg font-black text-white mt-0.5">
                                    {mem.planName} — {mem.beneficiaryName}
                                  </h3>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="px-3 py-1 rounded-xl bg-[#18261C] border border-[#39A751]/50 text-xs font-bold text-[#39A751]">
                                    {mem.status === 'active' ? 'ساري' : mem.status === 'paused' ? 'موقوف مؤقتًا' : mem.status === 'frozen' ? 'مجمد' : 'منتهي'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('gym')}
                                    className="px-3 py-1.5 rounded-xl bg-[#0A0D0B] hover:bg-[#18261C] border border-[#334238] text-xs font-bold text-white"
                                  >
                                    عرض التفاصيل
                                  </button>
                                </div>
                              </div>
                              <UnifiedSubscriptionTimelineBar
                                startDate={mem.startDate}
                                endDate={mem.endDate}
                                totalDays={metrics.totalDays}
                                usedDays={metrics.usedDays}
                                remainingDays={metrics.remainingDays}
                                completionPercentage={metrics.completionPercentage}
                                durationMonthsLabel={`${mem.planSnapshot.durationMonths} أشهر`}
                              />
                            </div>
                          );
                        })}

                        {personalSportsSubs.map((spMem) => {
                          const metrics = calculateMembershipDayMetrics(spMem.startDate, spMem.endDate);
                          return (
                            <div
                              key={spMem.id}
                              className="p-5 rounded-2xl bg-[#202A23] border border-[#334238] space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <span className="text-xs font-bold text-[#39A751] tabular-nums">
                                    الألعاب القتالية · {spMem.membershipNumber}
                                  </span>
                                  <h3 className="text-lg font-black text-white mt-0.5">
                                    {spMem.selectedSportName} — {spMem.planName}
                                  </h3>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="px-3 py-1 rounded-xl bg-[#18261C] border border-[#39A751]/50 text-xs font-extrabold text-[#39A751] tabular-nums">
                                    متبقي {spMem.sessionsRemaining} من {spMem.totalSessionsAllocated} حصة ({metrics.remainingDays} يوم)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('martial_arts')}
                                    className="px-3 py-1.5 rounded-xl bg-[#0A0D0B] hover:bg-[#18261C] border border-[#334238] text-xs font-bold text-white"
                                  >
                                    عرض التفاصيل
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Children Subscriptions ONLY when children exist */}
                  {myChildren.length > 0 && (
                    <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-black text-white">اشتراكات أطفالي</h2>
                          <p className="text-xs text-[#A6B5AA]">
                            بيانات اشتراكات أطفالك المسجلين في الألعاب القتالية
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {myChildren.map((child) => {
                          const childSub = mySportsMemberships.find(
                            (m) => m.beneficiaryId === child.id
                          );
                          const metrics = childSub
                            ? calculateMembershipDayMetrics(childSub.startDate, childSub.endDate)
                            : null;

                          return (
                            <div
                              key={child.id}
                              className="p-5 rounded-2xl bg-[#202A23] border border-[#334238] space-y-3"
                            >
                              <div className="flex items-center justify-between">
                                <div>
                                  <h3 className="text-base font-extrabold text-white">{child.fullName}</h3>
                                  <span className="text-xs text-[#A6B5AA]">
                                    صلة القرابة: {child.relationship} · العمر: {calculateExactAgeYears(child.birthDateGregorian)} سنة
                                  </span>
                                </div>
                                {child.linkedAccountUid && (
                                  <span className="text-[11px] font-bold text-[#39A751]">
                                    مرتبط بحساب مستقل
                                  </span>
                                )}
                              </div>

                              {childSub && metrics ? (
                                <div className="space-y-2 pt-2 border-t border-[#334238] text-xs">
                                  <div className="flex justify-between">
                                    <span className="text-[#A6B5AA]">الرياضة والباقة:</span>
                                    <span className="text-white font-bold">
                                      {childSub.selectedSportName} ({childSub.planName})
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-[#A6B5AA]">الأيام المتبقية:</span>
                                    <span className="text-white font-bold tabular-nums">
                                      {metrics.remainingDays} يوم
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-[#A6B5AA]">الحصص المستخدمة / المتبقية:</span>
                                    <span className="text-[#39A751] font-extrabold tabular-nums">
                                      استخدم {childSub.sessionsUsed} · متبقي {childSub.sessionsRemaining} من {childSub.totalSessionsAllocated}
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <div className="text-xs text-[#A6B5AA] pt-2 border-t border-[#334238]">
                                  لا يوجد اشتراك نشط حاليًا لهذا الطفل.
                                </div>
                              )}

                              <div className="flex flex-wrap items-center gap-2 pt-2">
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('martial_arts')}
                                  className="px-3 py-1.5 rounded-lg bg-[#18261C] hover:bg-[#334238] text-white text-xs font-bold"
                                >
                                  عرض التفاصيل
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSubscriptionModalPlan({
                                      category: 'martial_arts',
                                      planId: state.sportsPlans[0].id,
                                      preselectedBeneficiaryId: child.id,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-extrabold"
                                >
                                  {childSub ? 'التجديد' : 'طلب اشتراك في الألعاب القتالية'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Dedicated Child Martial Arts Enrollment Box (Always visible in Overview) */}
              <div className="p-6 rounded-3xl bg-[#18261C] border border-[#39A751]/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-[#39A751] flex items-center gap-1.5">
                    <Shield className="w-4 h-4" />
                    <span>تسجيل الأطفال في أكاديمية الألعاب القتالية</span>
                  </div>
                  <h3 className="text-base font-black text-white">
                    يمكنك إضافة طفلك في أحد اشتراكات الألعاب الرياضية القتالية المتاحة ({availableCombatNames})
                  </h3>
                  <p className="text-xs text-[#A6B5AA]">
                    يمكن تقديم طلب الاشتراك عن طريق إضافة بيانات الطفل أولاً ثم اختيار اللعبة القتالية والباقة المناسبة له مباشرة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddChildModal(true)}
                  className="px-5 py-3 rounded-2xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-black flex items-center gap-2 shrink-0 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة طفل جديد</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* TAB 2: MY PROFILE (بياناتي) */}
        {activeTab === 'profile' && (
          <div className="p-6 sm:p-8 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-6">
            <h2 className="text-xl font-black text-white">البيانات الشخصية الموثقة</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                <div className="text-xs text-[#A6B5AA]">الاسم الكامل</div>
                <div className="text-base font-extrabold text-white mt-1">
                  {activeCustomer.fullName}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                <div className="text-xs text-[#A6B5AA]">رقم الهوية الوطنية / الإقامة (محفوظ كنص)</div>
                <div className="text-base font-extrabold text-white tabular-nums mt-1">
                  {activeCustomer.nationalId}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                <div className="text-xs text-[#A6B5AA]">البريد الإلكتروني وحالة التحقق</div>
                <div className="text-sm font-extrabold text-white tabular-nums mt-1 flex items-center justify-between">
                  <span>{activeCustomer.email}</span>
                  <span className="text-xs text-[#39A751] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    مؤكد OTP
                  </span>
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                <div className="text-xs text-[#A6B5AA]">رقم الجوال بصيغة E.164</div>
                <div dir="ltr" className="text-base font-extrabold text-white tabular-nums text-right mt-1">
                  {activeCustomer.phone}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                <div className="text-xs text-[#A6B5AA]">
                  تاريخ الميلاد ({activeCustomer.calendarType === 'hijri' ? 'هجري أم القرى' : 'ميلادي'})
                </div>
                <div className="text-base font-extrabold text-white tabular-nums mt-1">
                  {activeCustomer.birthDateOriginal} (الميلادي: {activeCustomer.birthDateGregorian})
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                <div className="text-xs text-[#A6B5AA]">العمر الفعلي بتوقيت الرياض</div>
                <div className="text-base font-extrabold text-[#39A751] tabular-nums mt-1">
                  {calculateExactAgeYears(activeCustomer.birthDateGregorian)} سنة
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'gym' && <GymEntryCard customerUid={activeCustomer.uid} />}
        {/* TAB 3: GYM SUBSCRIPTIONS (اشتراكات الجيم — القسم 12) */}
        {activeTab === 'gym' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-white">تفاصيل عضويات الجيم</h2>
              <button
                type="button"
                onClick={() =>
                  setSubscriptionModalPlan({
                    category: 'gym',
                    planId: state.gymPlans[0].id,
                  })
                }
                className="px-4 py-2 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-extrabold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>طلب اشتراك جيم جديد</span>
              </button>
            </div>

            {myGymMemberships.length === 0 ? (
              <div className="p-8 rounded-3xl bg-[#1B251E] border border-[#334238] text-center space-y-3">
                <p className="text-base font-bold text-white">
                  لا يوجد اشتراك جيم شخصي في هذا الحساب حاليًا
                </p>
                <p className="text-xs text-[#A6B5AA]">
                  لا يشترط امتلاك عضوية جيم لإدارة اشتراكات أطفالك أو الاشتراك في الألعاب القتالية.
                </p>
              </div>
            ) : (
              myGymMemberships.map((mem) => {
                const metrics = calculateMembershipDayMetrics(mem.startDate, mem.endDate);
                const memOps = state.membershipOperations.filter((op) => op.membershipId === mem.id);
                return (
                  <div
                    key={mem.id}
                    className="p-6 sm:p-8 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#334238]">
                      <div>
                        <div className="text-xs text-[#39A751] font-bold tabular-nums">
                          رقم العضوية الموحد: {mem.membershipNumber}
                        </div>
                        <h3 className="text-2xl font-black text-white mt-0.5">
                          {mem.planName} — {mem.beneficiaryName}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-3.5 py-1.5 rounded-xl bg-[#202A23] border border-[#334238] text-xs font-extrabold text-white tabular-nums">
                          سعر الاشتراك المدفوع:{' '}
                          <strong className="text-[#39A751]">
                            {mem.pricePaidSar ?? mem.planSnapshot.priceSar} ريال
                          </strong>
                        </span>
                        {mem.lastActionBadge && (
                          <span className="px-3 py-1.5 rounded-xl bg-[#18261C] border border-[#39A751] text-xs font-black text-[#39A751]">
                            {mem.lastActionBadge}
                          </span>
                        )}
                        <span className="px-3 py-1.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-xs font-bold text-[#39A751]">
                          الحالة: {mem.status === 'active' ? 'ساري' : mem.status === 'expired' ? 'منتهي' : mem.status === 'paused' ? 'موقوف مؤقتًا' : 'مجمد'}
                        </span>
                      </div>
                    </div>

                    {/* Single Unified Duration & Dates Bar (No duplicate date boxes) */}
                    <UnifiedSubscriptionTimelineBar
                      startDate={mem.startDate}
                      endDate={mem.endDate}
                      totalDays={metrics.totalDays}
                      usedDays={metrics.usedDays}
                      remainingDays={metrics.remainingDays}
                      completionPercentage={metrics.completionPercentage}
                      durationMonthsLabel={`${mem.planSnapshot.durationMonths} أشهر`}
                    />

                    {/* Extension / Renewal History */}
                    {memOps.length > 0 && (
                      <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] space-y-2.5">
                        <div className="text-xs font-extrabold text-[#39A751]">
                          سجل التمديد والتجديد والباقات:
                        </div>
                        {memOps.map((op) => (
                          <div
                            key={op.id}
                            className="p-3 rounded-xl bg-[#18261C] border border-[#334238] flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-lg bg-[#39A751] text-[#0A0D0B] font-black">
                                {op.operationStatusLabel || (op.operationType === 'extend' ? 'تم التمديد' : op.operationType === 'renew' ? 'تم التجديد' : 'إجراء')}
                              </span>
                              {op.planName && (
                                <span className="font-extrabold text-white">
                                  الباقة: {op.planName}
                                </span>
                              )}
                              {op.planPriceSar !== undefined && (
                                <span className="px-2.5 py-0.5 rounded-lg bg-[#0A0D0B] border border-[#39A751]/50 text-[#39A751] font-black tabular-nums">
                                  السعر: {op.planPriceSar} ريال
                                </span>
                              )}
                            </div>
                            <div className="font-bold tabular-nums text-white">
                              من تاريخ <span className="text-[#39A751]">{op.beforeState.endDate}</span> إلى تاريخ <span className="text-[#39A751]">{op.afterState.endDate}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Two Circular Pause Indicators (Section 12) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <CircularMetricGauge
                        label="مؤشر أيام الإيقاف المؤقت"
                        used={mem.pauseDaysUsed}
                        total={mem.planSnapshot.maxPauseDaysTotal}
                        unitLabel="يوم"
                      />
                      <CircularMetricGauge
                        label="مؤشر عدد مرات الإيقاف"
                        used={mem.pauseCountUsed}
                        total={mem.planSnapshot.maxPauseCount}
                        unitLabel="مرات"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 4: MARTIAL ARTS SUBSCRIPTIONS (تفاصيل اشتراك الألعاب القتالية — القسم 15) */}
        {activeTab === 'martial_arts' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-white">اشتراكات الألعاب القتالية وسجل الحصص</h2>
                <p className="text-xs text-[#A6B5AA]">
                  تظهر هنا اشتراكاتك واشتراكات أطفالك المرتبطين بالحساب مع التحديث الفوري لرصيد الحصص
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSubscriptionModalPlan({
                    category: 'martial_arts',
                    planId: state.sportsPlans[0].id,
                  })
                }
                className="px-4 py-2 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-extrabold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>طلب اشتراك ألعاب قتالية</span>
              </button>
            </div>

            {mySportsMemberships.map((spMem) => {
              const dayMetrics = calculateMembershipDayMetrics(spMem.startDate, spMem.endDate);
              const memAttendance = state.sportsAttendance.filter(
                (a) => a.membershipId === spMem.id
              );

              return (
                <div
                  key={spMem.id}
                  className="p-6 sm:p-8 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#334238]">
                    <div>
                      <div className="text-xs text-[#39A751] font-bold tabular-nums">
                        رقم العضوية: {spMem.membershipNumber} · نوع الرصيد:{' '}
                        {spMem.balanceType === 'monthly'
                          ? 'رصيد شهري'
                          : spMem.balanceType === 'weekly'
                          ? 'رصيد أسبوعي'
                          : 'رصيد إجمالي طوال المدة'}
                      </div>
                      <h3 className="text-2xl font-black text-white mt-0.5">
                        المستفيد: {spMem.beneficiaryName}
                      </h3>
                      <div className="text-xs text-[#A6B5AA] mt-0.5">
                        الرياضة: <strong className="text-white">{spMem.selectedSportName}</strong> · الباقة:{' '}
                        <strong className="text-white">{spMem.planName}</strong>
                        {spMem.guardianName && (
                          <>
                            {' '}
                            · ولي الأمر المسؤول: <strong className="text-white">{spMem.guardianName}</strong>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-[#39A751]">
                        الحالة: {spMem.status === 'active' ? 'نشط' : spMem.status}
                      </span>
                    </div>
                  </div>

                  {/* Session Balance Indicator Cards (Section 15) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-2xl bg-[#18261C] border border-[#39A751]/40">
                      <div className="text-xs text-[#A6B5AA]">إجمالي الحصص المخصصة</div>
                      <div className="text-3xl font-black text-white tabular-nums mt-1">
                        {spMem.totalSessionsAllocated} <span className="text-xs font-normal">حصة</span>
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                      <div className="text-xs text-[#A6B5AA]">الحصص المستخدمة</div>
                      <div className="text-3xl font-black text-white tabular-nums mt-1">
                        {spMem.sessionsUsed} <span className="text-xs font-normal">حصة</span>
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#18261C] border border-[#39A751]">
                      <div className="text-xs text-[#39A751] font-bold">الحصص المتبقية الآن</div>
                      <div className="text-3xl font-black text-[#39A751] tabular-nums mt-1">
                        {spMem.sessionsRemaining} <span className="text-xs font-normal">حصة</span>
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                      <div className="text-xs text-[#A6B5AA]">رصيد الفترة الحالية</div>
                      <div className="text-lg font-black text-white tabular-nums mt-1">
                        متبقي {spMem.currentPeriodSessionsRemaining} من {spMem.currentPeriodSessionsAllocated}
                      </div>
                      <div className="text-[11px] text-[#A6B5AA] tabular-nums mt-0.5">
                        {spMem.currentPeriodStartDate} إلى {spMem.currentPeriodEndDate}
                      </div>
                    </div>
                  </div>

                  {/* Duration Indicator Bar (مؤشر المدة) */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between text-xs gap-2">
                      <span className="text-white font-bold">
                        مؤشر مدة الاشتراك: من {spMem.startDate} إلى {spMem.endDate}
                      </span>
                      <span className="text-[#A6B5AA] tabular-nums">
                        إجمالي الأيام: <strong className="text-white">{dayMetrics.totalDays}</strong> · المستخدمة:{' '}
                        <strong className="text-white">{dayMetrics.usedDays}</strong> · المتبقية:{' '}
                        <strong className="text-[#39A751]">{dayMetrics.remainingDays} يوم</strong>
                      </span>
                    </div>
                    <div className="w-full h-3.5 rounded-full bg-[#0A0D0B] border border-[#334238] overflow-hidden p-0.5">
                      <div
                        className="h-full rounded-full bg-[#39A751]"
                        style={{ width: `${dayMetrics.completionPercentage}%` }}
                      />
                    </div>
                  </div>

                  {/* Attendance History for this Membership */}
                  <div className="space-y-3 pt-2">
                    <h4 className="text-sm font-extrabold text-white">
                      سجل حضور الحصص للمستفيد ({spMem.beneficiaryName})
                    </h4>
                    <div className="overflow-x-auto rounded-2xl border border-[#334238]">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-[#18261C] text-[#A6B5AA] border-b border-[#334238]">
                          <tr>
                            <th className="py-3 px-4">التاريخ</th>
                            <th className="py-3 px-4">الوقت</th>
                            <th className="py-3 px-4">الرياضة</th>
                            <th className="py-3 px-4">المستفيد</th>
                            <th className="py-3 px-4">حالة الحضور</th>
                            <th className="py-3 px-4">الرصيد المتبقي بعد الحضور</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#334238] bg-[#202A23]">
                          {memAttendance.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-[#A6B5AA]">
                                لم يتم تسجيل حضور حصص لهذه العضوية بعد
                              </td>
                            </tr>
                          ) : (
                            memAttendance.map((att) => (
                              <tr key={att.id} className="hover:bg-[#1B251E]">
                                <td className="py-3 px-4 tabular-nums font-bold text-white">
                                  {att.attendanceDate}
                                </td>
                                <td className="py-3 px-4 tabular-nums text-[#A6B5AA]">
                                  {att.attendanceTime}
                                </td>
                                <td className="py-3 px-4 text-white">{att.sportName}</td>
                                <td className="py-3 px-4 font-bold text-white">
                                  {att.beneficiaryName}
                                </td>
                                <td className="py-3 px-4">
                                  {att.status === 'present' ? (
                                    <span className="text-[#39A751] font-bold">حاضر (-1 حصة)</span>
                                  ) : (
                                    <span className="text-amber-400 font-bold">
                                      تم عكس الحضور (+1 حصة) — {att.reversalReason}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 tabular-nums font-extrabold text-[#39A751]">
                                  {att.remainingBalanceAfter} حصص
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 5: MY CHILDREN (أطفالي — القسم 8 والقسم 17) */}
        {activeTab === 'children' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-3xl bg-[#1B251E] border border-[#334238]">
              <div>
                <h2 className="text-xl font-black text-white">إدارة حسابات واشتراكات أطفالي</h2>
                <p className="text-xs text-[#A6B5AA] mt-0.5">
                  يمكنك إضافة عدة أطفال دون حد ثابت، واختيار باقة مستقلة لكل طفل، أو ربط حساب دخول مستقل للابن المؤهل دون تكرار ملفه أو عضويته.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddChildModal(true)}
                className="px-5 py-2.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-extrabold text-xs sm:text-sm flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة طفل جديد</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {myChildren.map((child) => {
                const childSub = mySportsMemberships.find(
                  (m) => m.beneficiaryId === child.id
                );
                const dayMetrics = childSub
                  ? calculateMembershipDayMetrics(childSub.startDate, childSub.endDate)
                  : null;
                const childAge = calculateExactAgeYears(child.birthDateGregorian);

                return (
                  <div
                    key={child.id}
                    className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] flex flex-col justify-between space-y-5"
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#334238]">
                        <div>
                          <h3 className="text-xl font-black text-white">{child.fullName}</h3>
                          <div className="text-xs text-[#A6B5AA] mt-1 tabular-nums">
                            صلة القرابة: <strong className="text-white">{child.relationship}</strong> · الهوية:{' '}
                            <strong className="text-white">{child.nationalId}</strong> · العمر:{' '}
                            <strong className="text-[#39A751]">{childAge} سنة</strong>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#39A751]">
                          {childSub ? 'مشترك نشط' : 'بدون اشتراك حالي'}
                        </span>
                      </div>

                      {childSub && dayMetrics ? (
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div className="p-3 rounded-xl bg-[#202A23] border border-[#334238]">
                            <div className="text-[#A6B5AA]">الرياضة المعتمدة</div>
                            <div className="font-extrabold text-white mt-0.5">
                              {childSub.selectedSportName}
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-[#202A23] border border-[#334238]">
                            <div className="text-[#A6B5AA]">الباقة والحالة</div>
                            <div className="font-extrabold text-white mt-0.5">
                              {childSub.planName} ({childSub.status === 'active' ? 'نشط' : childSub.status})
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-[#202A23] border border-[#334238]">
                            <div className="text-[#A6B5AA]">الأيام المتبقية</div>
                            <div className="text-base font-black text-white tabular-nums mt-0.5">
                              {dayMetrics.remainingDays} يوم
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-[#18261C] border border-[#39A751]/50">
                            <div className="text-[#A6B5AA]">رصيد الحصص (المستخدم / المتبقي)</div>
                            <div className="text-sm font-black text-[#39A751] tabular-nums mt-0.5">
                              استخدم {childSub.sessionsUsed} · متبقي {childSub.sessionsRemaining}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] text-xs text-[#A6B5AA]">
                          لم يتم تفعيل باقة ألعاب قتالية لهذا الطفل بعد. اضغط «إضافة اشتراك» لاختيار باقة.
                        </div>
                      )}

                      {/* Independent Child Login Account Status */}
                      <div className="p-3.5 rounded-2xl bg-[#18261C]/70 border border-[#334238] flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-white">حساب الدخول المستقل للابن</div>
                          <div className="text-[11px] text-[#A6B5AA]">
                            {child.linkedAccountUid
                              ? 'مرتبط بحساب مستقل ويعرض نفس العضوية ورصيد الحصص مباشرة دون تكرار'
                              : childAge >= state.cmsContent.minIndependentChildAge
                              ? `مؤهل لإنشاء وربط حساب مستقل (العمر ${childAge} سنة ≥ ${state.cmsContent.minIndependentChildAge} سنة)`
                              : `غير مؤهل لحساب مستقل (العمر أقل من ${state.cmsContent.minIndependentChildAge} سنة — يستمر ولي الأمر في إدارته)`}
                          </div>
                        </div>
                        {!child.linkedAccountUid && (
                          <button
                            type="button"
                            onClick={() => {
                              setLinkingChild(child);
                              setLinkErr(null);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[#202A23] hover:bg-[#334238] border border-[#334238] text-[#39A751] font-bold flex items-center gap-1 shrink-0"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>ربط حساب مستقل</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Required Action Buttons per Child Card (Section 17) */}
                    <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#334238]">
                      <button
                        type="button"
                        onClick={() => setActiveTab('martial_arts')}
                        className="px-4 py-2 rounded-xl bg-[#202A23] hover:bg-[#334238] text-white text-xs font-bold"
                      >
                        عرض التفاصيل
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSubscriptionModalPlan({
                            category: 'martial_arts',
                            planId: state.sportsPlans[0].id,
                            preselectedBeneficiaryId: child.id,
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-[#18261C] hover:bg-[#334238] border border-[#39A751]/50 text-[#39A751] text-xs font-bold flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>التجديد</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSubscriptionModalPlan({
                            category: 'martial_arts',
                            planId: state.sportsPlans[0].id,
                            preselectedBeneficiaryId: child.id,
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] text-xs font-extrabold flex items-center gap-1.5 mr-auto"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة اشتراك</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 6: SUBSCRIPTION REQUESTS (طلبات الاشتراك) */}
        {activeTab === 'requests' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
            <h2 className="text-lg font-black text-white">طلبات الاشتراك وحالة التحقق من الدفع</h2>
            <div className="overflow-x-auto rounded-2xl border border-[#334238]">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#18261C] text-[#A6B5AA] border-b border-[#334238]">
                  <tr>
                    <th className="py-3 px-4">رقم الطلب</th>
                    <th className="py-3 px-4">المستفيد</th>
                    <th className="py-3 px-4">الباقة</th>
                    <th className="py-3 px-4">المبلغ</th>
                    <th className="py-3 px-4">حالة التحقق من الدفع</th>
                    <th className="py-3 px-4">حالة الطلب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#334238] bg-[#202A23]">
                  {myRequests.map((req) => (
                    <tr key={req.id}>
                      <td className="py-3 px-4 font-bold tabular-nums text-white">
                        {req.requestNumber}
                      </td>
                      <td className="py-3 px-4 text-white">{req.beneficiaryName}</td>
                      <td className="py-3 px-4 text-white">
                        {req.planName}
                        {req.selectedSportName ? ` (${req.selectedSportName})` : ''}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-bold text-[#39A751]">
                        {req.amountSar} ريال
                      </td>
                      <td className="py-3 px-4">
                        {req.paymentStatus === 'verified' ? (
                          <span className="text-[#39A751] font-bold">تم التحقق من الدفع</span>
                        ) : req.paymentStatus === 'rejected' ? (
                          <span className="text-red-400 font-bold">مرفوض</span>
                        ) : (
                          <span className="text-amber-400 font-bold flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            بانتظار مراجعة الدفع الفعلي
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {req.requestStatus === 'approved'
                          ? 'تمت الموافقة وتفعيل العضوية'
                          : req.requestStatus === 'rejected'
                          ? `مرفوض (${req.rejectionReason})`
                          : 'قيد المراجعة لدى الإدارة'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 7: ATTENDANCE LOG (سجل الحضور) */}
        {activeTab === 'attendance' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
            <h2 className="text-lg font-black text-white">سجل حضور الحصص التدريبية</h2>
            <div className="overflow-x-auto rounded-2xl border border-[#334238]">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#18261C] text-[#A6B5AA] border-b border-[#334238]">
                  <tr>
                    <th className="py-3 px-4">التاريخ</th>
                    <th className="py-3 px-4">الوقت</th>
                    <th className="py-3 px-4">المستفيد</th>
                    <th className="py-3 px-4">الرياضة</th>
                    <th className="py-3 px-4">الحالة</th>
                    <th className="py-3 px-4">الرصيد المتبقي بعد الحصة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#334238] bg-[#202A23]">
                  {myAttendanceLogs.map((att) => (
                    <tr key={att.id}>
                      <td className="py-3 px-4 tabular-nums font-bold text-white">
                        {att.attendanceDate}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-[#A6B5AA]">
                        {att.attendanceTime}
                      </td>
                      <td className="py-3 px-4 font-bold text-white">{att.beneficiaryName}</td>
                      <td className="py-3 px-4 text-white">{att.sportName}</td>
                      <td className="py-3 px-4">
                        {att.status === 'present' ? (
                          <span className="text-[#39A751] font-bold">حضور مؤكد (-1 حصة)</span>
                        ) : (
                          <span className="text-amber-400 font-bold">معكوس إداريًا (+1 حصة)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-extrabold text-[#39A751]">
                        {att.remainingBalanceAfter} حصص
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 8: NOTIFICATIONS (الإشعارات) */}
        {activeTab === 'notifications' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
            <h2 className="text-lg font-black text-white">الإشعارات الفورية</h2>
            <div className="space-y-3">
              {myNotifications.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#202A23] text-center text-xs text-[#A6B5AA]">
                  لا توجد إشعارات جديدة
                </div>
              ) : (
                myNotifications.map((n) => (
                  <div
                    key={n.id}
                    className="p-4 rounded-2xl bg-[#202A23] border border-[#334238] flex items-start justify-between gap-4"
                  >
                    <div>
                      <h4 className="text-sm font-bold text-[#39A751]">{n.title}</h4>
                      <p className="text-xs text-white mt-1">{n.message}</p>
                    </div>
                    <span className="text-[11px] text-[#A6B5AA] tabular-nums shrink-0">
                      {n.createdAt.slice(0, 10)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 9: SETTINGS (الإعدادات) */}
        {activeTab === 'settings' && (
          <div className="p-6 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4">
            <h2 className="text-lg font-black text-white">إعدادات الحساب والخصوصية</h2>
            <p className="text-xs text-[#A6B5AA]">
              يتم تشفير وحماية بيانات الهوية الوطنية وتواريخ الميلاد وبيانات الأطفال وفق ضوابط الخصوصية وصلاحيات الوصول (RBAC & Firestore Security Rules).
            </p>
          </div>
        )}
        </div>
      </div>

      {/* Modal: Add New Child */}
      {showAddChildModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="إضافة طفل جديد"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#1B251E] border border-[#334238] p-6 space-y-4">
            <h3 className="text-lg font-black text-white">إضافة طفل / تابع جديد تحت حساب ولي الأمر</h3>
            <form onSubmit={onAddChildSubmit} className="space-y-4">
              <div>
                <label htmlFor="child-name-input" className="block text-xs font-bold text-[#A6B5AA] mb-1">
                  اسم الطفل الكامل <span className="text-[#39A751]">*</span>
                </label>
                <input
                  id="child-name-input"
                  type="text"
                  required
                  value={childFullName}
                  onChange={(e) => setChildFullName(e.target.value)}
                  placeholder="مثال: عبدالعزيز بن فهد العتيبي"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-sm"
                />
              </div>

              <SaudiNationalIdInput
                id="child-national-id"
                label="رقم هوية الطفل أو الإقامة"
                value={childNationalId}
                onChange={setChildNationalId}
              />

              <div>
                <label htmlFor="child-relation-select" className="block text-xs font-bold text-[#A6B5AA] mb-1">
                  صلة القرابة
                </label>
                <LifeGymSelect
                  id="child-relation-select"
                  ariaLabel="صلة القرابة"
                  value={childRelation}
                  onChange={(val) => setChildRelation(val as any)}
                  options={[
                    { value: 'ابن', label: 'ابن' },
                    { value: 'ابنة', label: 'ابنة' },
                    { value: 'أخ أصغر', label: 'أخ أصغر' },
                    { value: 'أخت صغرى', label: 'أخت صغرى' },
                    { value: 'تابع', label: 'تابع' },
                  ]}
                />
              </div>

              <BirthDateInput
                calendarType={childCalType}
                value={childDob}
                onChange={(cal, formatted) => {
                  setChildCalType(cal);
                  setChildDob(formatted);
                }}
              />

              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={childConsent}
                  onChange={(e) => setChildConsent(e.target.checked)}
                  className="rounded accent-[#39A751]"
                />
                <span>أقر بصفتي ولي الأمر المسؤول بصحة البيانات والموافقة على ضوابط حماية بيانات الطفل</span>
              </label>

              {childFormErr && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-300">
                  {childFormErr}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddChildModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#202A23] text-xs font-bold text-[#A6B5AA]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#39A751] text-[#0A0D0B] text-xs font-extrabold"
                >
                  حفظ ملف الطفل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Link Independent Account to Eligible Child */}
      {linkingChild && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ربط حساب دخول مستقل للابن المؤهل"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#1B251E] border border-[#334238] p-6 space-y-4">
            <h3 className="text-lg font-black text-white">
              إنشاء وربط حساب مستقل للمستفيد: {linkingChild.fullName}
            </h3>
            <p className="text-xs text-[#A6B5AA]">
              يبقى للطفل ملف واحد واشتراك واحد دون تكرار، ويظهر نفس رصيد الحصص وسجل الحضور في حسابك وحسابه المستقل مباشرة.
            </p>
            <form onSubmit={onLinkChildSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#A6B5AA] mb-1">
                  البريد الإلكتروني المستقل للابن
                </label>
                <input
                  dir="ltr"
                  type="email"
                  required
                  value={linkEmail}
                  onChange={(e) => setLinkEmail(e.target.value)}
                  placeholder="youth@example.sa"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-sm text-left"
                />
              </div>

              <SaudiPhoneInput
                id="link-child-phone"
                label="رقم جوال الابن المستقل"
                value={linkPhone}
                onChange={(local) => setLinkPhone(local)}
              />

              <div>
                <label className="block text-xs font-bold text-[#A6B5AA] mb-1">
                  كلمة المرور لحساب الابن المستقل
                </label>
                <input
                  dir="ltr"
                  type="password"
                  required
                  value={linkPassword}
                  onChange={(e) => setLinkPassword(e.target.value)}
                  placeholder="8+ خانات أحرف وأرقام"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] text-white text-sm text-left"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={linkConsent}
                  onChange={(e) => setLinkConsent(e.target.checked)}
                  className="rounded accent-[#39A751]"
                />
                <span>أوافق بصفتي ولي الأمر على منح حساب دخول مستقل مرتبط بملف الابن</span>
              </label>

              {linkErr && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-300">
                  {linkErr}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLinkingChild(null)}
                  className="px-4 py-2 rounded-xl bg-[#202A23] text-xs font-bold text-[#A6B5AA]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#39A751] text-[#0A0D0B] text-xs font-extrabold"
                >
                  تأكيد الربط الآمن
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
