import React, { useState, useEffect } from 'react';
import { useLifeGym } from '../context/LifeGymContext.tsx';
import {
  LifeGymLogo,
  MartialArtsVisualGallery,
  OfferPeriodBadge,
  SocialMediaIconsBar,
} from './BrandVisuals.tsx';
import {
  Dumbbell,
  ShieldCheck,
  Users,
  CalendarCheck,
  MapPin,
  Phone,
  MessageCircle,
  Check,
  Send,
  UserCheck,
  LayoutDashboard,
  UserPlus,
  ExternalLink,
  Award,
  Menu,
  X,
  ChevronDown,
  User,
} from 'lucide-react';

export const PublicWebsite: React.FC = () => {
  const {
    state,
    isCustomerAuthenticated,
    setViewMode,
    setAuthModalOpen,
    setSubscriptionModalPlan,
    handleSubmitContactInquiry,
    pushToast,
  } = useLifeGym();

  const { cmsContent, gymPlans, sportsPlans, sportsPrograms } = state;
  const publishedGymPlans = [...gymPlans]
    .filter((p) => p.isPublished)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const publishedSportsPlans = [...sportsPlans]
    .filter((p) => p.isPublished)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const [inqName, setInqName] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [inqSubject, setInqSubject] = useState('استفسار عن اشتراكات الجيم والألعاب القتالية');
  const [inqMessage, setInqMessage] = useState('');
  const [inqSent, setInqSent] = useState(false);

  const navItems: { id: string; label: string }[] = [
    { id: 'hero', label: 'الرئيسية' },
    { id: 'about', label: 'من نحن' },
    { id: 'why-us', label: 'لماذا لايف جيم' },
    { id: 'gym-plans', label: 'اشتراكات الجيم' },
    { id: 'martial-arts', label: 'الألعاب القتالية' },
    { id: 'contact', label: 'الموقع والتواصل' },
  ];

  const [activeNavId, setActiveNavId] = useState<string>('hero');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      if (scrollY < 100) {
        setActiveNavId('hero');
        return;
      }

      const viewportTrigger = scrollY + 180;
      let currentSection = 'hero';

      for (const item of navItems) {
        const el = document.getElementById(item.id);
        if (el) {
          const top = el.offsetTop;
          if (viewportTrigger >= top) {
            currentSection = item.id;
          }
        }
      }

      if (window.innerHeight + scrollY >= document.documentElement.scrollHeight - 60) {
        currentSection = 'contact';
      }

      setActiveNavId(currentSection);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const renderFeatureIcon = (iconName: string) => {
    switch (iconName) {
      case 'ShieldCheck':
        return <ShieldCheck className="w-6 h-6 text-[#39A751]" />;
      case 'Users':
        return <Users className="w-6 h-6 text-[#39A751]" />;
      case 'CalendarCheck':
        return <CalendarCheck className="w-6 h-6 text-[#39A751]" />;
      default:
        return <Dumbbell className="w-6 h-6 text-[#39A751]" />;
    }
  };

  const onContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inqName.trim() || !inqPhone.trim() || !inqMessage.trim()) return;
    await handleSubmitContactInquiry({
      fullName: inqName,
      phone: inqPhone,
      subject: inqSubject,
      message: inqMessage,
    });
    setInqName('');
    setInqPhone('');
    setInqMessage('');
    setInqSent(true);
  };

  return (
    <div className="min-h-screen bg-[#0A0D0B] text-white">
      {/* Top Bar Contract: 3 zones separated by gap */}
      <header className="sticky top-0 z-40 bg-[#0A0D0B]/95 backdrop-blur-md border-b border-[#334238]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-[5rem] py-2 flex items-center justify-between gap-2 sm:gap-6 lg:gap-8">
          {/* Zone 1: Brand Title */}
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="shrink-0 whitespace-nowrap"
          >
            <LifeGymLogo variant="public" />
          </a>

          {/* Zone 2: Concise single-line nav links starting with الرئيسية (Shown on Tablet Landscape & Desktop) */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:landscape:flex lg:flex items-center gap-6 lg:gap-7 text-sm font-bold"
          >
            {navItems.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setActiveNavId(item.id);
                    if (item.id === 'hero') {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    } else {
                      const targetEl = document.getElementById(item.id);
                      if (targetEl) {
                        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                    }
                  }}
                  className={`transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#39A751] hover:text-[#39A751]'
                      : 'text-white hover:text-[#39A751]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action (Icon Only) + Staff Dashboard Icon Button + Mobile/Tablet-Portrait Dropdown Toggle Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              aria-label="حسابي / تسجيل جديد"
              title="حسابي / تسجيل جديد"
              className="w-10 h-10 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] flex items-center justify-center transition-colors shrink-0 shadow-sm"
            >
              <User className="w-5 h-5 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={() => setViewMode('admin')}
              aria-label="لوحة إدارة الموظفين"
              title="لوحة إدارة الموظفين"
              className="w-10 h-10 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] flex items-center justify-center transition-colors shrink-0 shadow-sm"
            >
              <LayoutDashboard className="w-5 h-5 stroke-[2.5]" />
            </button>

            <button
              type="button"
              aria-label="فتح أو إغلاق القائمة الرئيسية"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className={`flex md:landscape:hidden lg:hidden px-3 py-2.5 rounded-xl border font-extrabold text-xs items-center gap-1.5 transition-colors shrink-0 ${
                mobileNavOpen
                  ? 'bg-[#39A751] text-[#0A0D0B] border-[#39A751]'
                  : 'bg-[#18261C] text-white border-[#334238] hover:border-[#39A751]'
              }`}
            >
              {mobileNavOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4 text-[#39A751]" />
              )}
              <span>القائمة</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${mobileNavOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* Collapsible Dropdown Menu for Mobile & Tablet Portrait ONLY */}
        {mobileNavOpen && (
          <div className="block md:landscape:hidden lg:hidden border-t border-[#334238] bg-[#1B251E] px-4 py-3 shadow-2xl">
            <nav
              aria-label="القائمة المنسدلة للموقع"
              className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
            >
              {navItems.map((item) => {
                const isActive = activeNavId === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveNavId(item.id);
                      setMobileNavOpen(false);
                      if (item.id === 'hero') {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      } else {
                        const targetEl = document.getElementById(item.id);
                        if (targetEl) {
                          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                      }
                    }}
                    className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-between transition-colors ${
                      isActive
                        ? 'bg-[#39A751] text-[#0A0D0B]'
                        : 'bg-[#18261C]/70 text-white hover:bg-[#202A23] hover:text-[#39A751]'
                    }`}
                  >
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* 4.1 HERO SECTION */}
        <section
          id="hero"
          className="relative overflow-hidden py-16 lg:py-24 border-b border-[#334238]"
        >
          {/* Cinematic dark green architectural lighting backdrop */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(57,167,81,0.22),rgba(24,38,28,0.4)_45%,#0A0D0B_80%)] pointer-events-none"
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                <div className="text-xs font-bold text-[#39A751] tracking-wide">
                  نادي اللياقة البدنية والألعاب القتالية في الرياض · حي النسيم
                </div>

                <h1
                  style={{ textWrap: 'balance' }}
                  className="text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-[1.15]"
                >
                  {cmsContent.heroTitle}
                </h1>

                <p className="text-lg sm:text-xl text-[#A6B5AA] font-medium max-w-2xl leading-relaxed">
                  {cmsContent.heroSubtitle}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <a
                    href="#gym-plans"
                    className="px-7 py-3.5 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-base transition-colors whitespace-nowrap"
                  >
                    {cmsContent.heroPrimaryCta}
                  </a>
                  <a
                    href="#about"
                    className="px-7 py-3.5 rounded-xl bg-[#1B251E] hover:bg-[#202A23] border border-[#334238] text-white font-bold text-base transition-colors whitespace-nowrap"
                  >
                    {cmsContent.heroSecondaryCta}
                  </a>
                </div>

                <div className="pt-4 flex flex-wrap items-center gap-6 text-xs text-[#A6B5AA] border-t border-[#334238]/70">
                  <span>اشتراكات الجيم تبدأ من <strong className="text-white tabular-nums">399 ريال</strong></span>
                  <span>·</span>
                  <span>الألعاب القتالية <strong className="text-white tabular-nums">299 ريال / 12 حصة شهريًا</strong></span>
                  <span>·</span>
                  <span>بوابة خاصة لأولياء الأمور والأبناء</span>
                </div>
              </div>

              {/* Hero Right Visual Frame */}
              <div className="lg:col-span-5 flex">
                <div className="w-full rounded-3xl bg-[#1B251E] border border-[#334238] p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(57,167,81,0.25),transparent_65%)] pointer-events-none" />
                  <div className="relative z-10 flex items-center justify-between">
                    <LifeGymLogo compact />
                    <span className="text-xs text-[#A6B5AA] tabular-nums">RIYADH · AL NASEEM</span>
                  </div>

                  <div className="relative z-10 my-8 space-y-4">
                    <div className="p-4 rounded-2xl bg-[#18261C] border border-[#334238]">
                      <div className="text-xs text-[#39A751] font-bold">عروض الجيم الحصرية</div>
                      <div className="text-2xl font-black text-white mt-1 tabular-nums">
                        3 أشهر بـ 399 ريال <span className="text-xs text-[#A6B5AA] line-through">900 ريال</span>
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#202A23] border border-[#334238]">
                      <div className="text-xs text-[#39A751] font-bold">أكاديمية الألعاب القتالية للشباب والأطفال</div>
                      <div className="text-xl font-black text-white mt-1 tabular-nums">
                        12 حصة شهريًا بـ 299 ريال <span className="text-xs text-[#A6B5AA] line-through">450 ريال</span>
                      </div>
                      <div className="text-xs text-[#A6B5AA] mt-1">
                        كيك بوكسينج (Kickboxing) · ووشو كونغ فو (Wushu Kung Fu)
                      </div>
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center justify-between text-xs text-[#A6B5AA]">
                    <span>شارع سعد بن أبي وقاص — بجوار أسواق العثيم</span>
                    <span className="text-[#39A751] font-bold tabular-nums">{cmsContent.phoneLocal}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4.2 ABOUT US (من نحن) */}
        <section id="about" className="py-16 lg:py-20 border-b border-[#334238]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="text-xs font-bold text-[#39A751]">تعرف على نادينا</div>
                <h2 className="text-3xl font-black text-white">{cmsContent.aboutTitle}</h2>
                <p className="text-base font-bold text-white/90">{cmsContent.aboutSubtitle}</p>
                <p className="text-sm sm:text-base text-[#A6B5AA] leading-relaxed">
                  {cmsContent.aboutDescription}
                </p>
              </div>
              <div className="lg:col-span-5 grid grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-[#1B251E] border border-[#334238]">
                  <div className="text-3xl font-black text-[#39A751] tabular-nums">100%</div>
                  <div className="text-sm font-bold text-white mt-1">متابعة رقمية فورية</div>
                  <p className="text-xs text-[#A6B5AA] mt-1">
                    احتساب دقيق للأيام الفعلية ورصيد الحصص التدريبية بتوقيت الرياض.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-[#1B251E] border border-[#334238]">
                  <div className="text-3xl font-black text-[#39A751] tabular-nums">12</div>
                  <div className="text-sm font-bold text-white mt-1">حصة قتالية شهريًا</div>
                  <p className="text-xs text-[#A6B5AA] mt-1">
                    تأسيس رياضي متكامل في الكيك بوكسينج والووشو كونغ فو للشباب والأطفال.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4.3 WHY LIFE GYM (لماذا لايف جيم؟) */}
        <section id="why-us" className="py-16 lg:py-20 bg-[#18261C]/30 border-b border-[#334238]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <div className="text-xs font-bold text-[#39A751] mb-2">مميزات النادي</div>
              <h2 className="text-3xl font-black text-white">{cmsContent.whyLifeGymTitle}</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...cmsContent.features]
                .sort((a, b) => a.order - b.order)
                .map((feat, idx) => (
                  <div
                    key={feat.id}
                    className="p-6 rounded-2xl bg-[#1B251E] border border-[#334238] flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="w-12 h-12 rounded-xl bg-[#18261C] border border-[#334238] flex items-center justify-center">
                        {renderFeatureIcon(feat.iconName)}
                      </div>
                      <h3 className="text-lg font-extrabold text-white">
                        0{idx + 1}. {feat.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#A6B5AA] leading-relaxed">
                        {feat.description}
                      </p>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </section>

        {/* 4.4 GYM SUBSCRIPTIONS (اشتراكات الجيم) */}
        <section id="gym-plans" className="py-16 lg:py-24 border-b border-[#334238]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div>
                <div className="text-xs font-bold text-[#39A751] mb-2">باقات اللياقة البدنية والحديد</div>
                <h2 className="text-3xl sm:text-4xl font-black text-white">اشتراكات الجيم المعتمدة</h2>
              </div>
              <p className="text-xs sm:text-sm text-[#A6B5AA]">
                جميع الباقات تشمل حفظ نسخة من شروط الباقة عند التفعيل وإمكانية الإيقاف المؤقت وفق الرصيد المعتمد.
              </p>
            </div>

            <div
              className={`grid gap-5 items-stretch ${
                publishedGymPlans.length === 1
                  ? 'grid-cols-1'
                  : publishedGymPlans.length === 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : publishedGymPlans.length === 3
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {publishedGymPlans.map((plan, index) => {
                const isFeatured = index === 1;
                const offerMode = plan.offerDisplayMode || 'range';
                const accessLine =
                  plan.cardAccessText || 'دخول كامل لصالات الحديد والكارديو واللياقة';
                const showAccess = plan.showAccessText !== false;
                const showPause = plan.showPauseInfo !== false;

                return (
                  <div
                    key={plan.id}
                    className={`rounded-3xl p-6 flex flex-col justify-between border transition-transform ${
                      isFeatured
                        ? 'bg-[#18261C] border-[#39A751]'
                        : 'bg-[#1B251E] border-[#334238]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xl font-black text-white whitespace-nowrap">{plan.name}</h3>
                        {plan.badgeText && (
                          <span className="text-[11px] font-bold text-[#39A751] whitespace-nowrap">
                            {plan.badgeText}
                          </span>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#334238]">
                        <div className="flex items-baseline gap-2.5">
                          <span className="text-3xl sm:text-4xl font-black text-white tabular-nums">
                            {plan.priceSar}
                          </span>
                          <span className="text-sm font-bold text-[#39A751]">ريال</span>
                          <span className="text-sm text-[#A6B5AA] line-through tabular-nums">
                            {plan.previousPriceSar} ريال
                          </span>
                        </div>
                        <div className="text-xs text-[#A6B5AA] mt-1 tabular-nums">
                          المدة: {plan.durationMonths} أشهر تقويمية فعلية
                          {plan.BonusDays > 0 ? (
                            <span className="text-[#39A751] font-extrabold">
                              {' '}
                              + {plan.BonusDays} يوم إضافي
                            </span>
                          ) : (
                            ''
                          )}
                        </div>
                      </div>

                      {(showAccess || showPause) && (
                        <ul className="space-y-2.5 text-xs text-[#A6B5AA] pt-2">
                          {showAccess && (
                            <li className="flex items-start gap-2 text-white">
                              <Check className="w-4 h-4 text-[#39A751] shrink-0 mt-0.5" />
                              <span>{accessLine}</span>
                            </li>
                          )}
                          {showPause && (
                            <li className="flex items-start gap-2">
                              <Check className="w-4 h-4 text-[#39A751] shrink-0 mt-0.5" />
                              <span>
                                إمكانية الإيقاف المؤقت:{' '}
                                {plan.allowPause && plan.maxPauseCount > 0
                                  ? `${plan.maxPauseCount} مرات (${plan.maxPauseDaysTotal} يوم)`
                                  : 'غير متاح'}
                              </span>
                            </li>
                          )}
                        </ul>
                      )}
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#334238] space-y-3">
                      {/* Separated & Distinct Non-Overflowing Offer Period Banner */}
                      <OfferPeriodBadge
                        mode={offerMode}
                        startsAt={plan.offerStartsAt}
                        endsAt={plan.offerEndsAt}
                      />

                      <button
                        type="button"
                        onClick={() => {
                          setSubscriptionModalPlan({
                            category: 'gym',
                            planId: plan.id,
                          });
                          if (!isCustomerAuthenticated) {
                            setAuthModalOpen(true);
                            pushToast('info', 'يرجى تسجيل الدخول أولاً لإتمام طلب الاشتراك');
                          }
                        }}
                        className={`w-full py-3 px-3 rounded-xl font-extrabold text-xs sm:text-sm transition-colors ${
                          isFeatured
                            ? 'bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B]'
                            : 'bg-[#202A23] hover:bg-[#39A751] hover:text-[#0A0D0B] text-white'
                        }`}
                      >
                        اشترك الآن
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4.5 MARTIAL ARTS SECTION (قسم الألعاب القتالية — مستقل أسفل اشتراكات الجيم مباشرة) */}
        <section
          id="martial-arts"
          className="py-16 lg:py-24 bg-[#18261C]/40 border-b border-[#334238]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-3 mb-10">
              <div className="text-xs font-bold text-[#39A751]">
                أكاديمية الفنون القتالية للأطفال والشباب (حتى {cmsContent.maxMartialArtsAgeDefault} سنة)
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white">
                {cmsContent.martialArtsSectionTitle}
              </h2>
              <p className="text-lg sm:text-xl font-bold text-[#39A751]">
                {cmsContent.martialArtsMarketingSubtitle}
              </p>
              <p className="text-xs sm:text-sm text-[#A6B5AA]">
                لا يُشترط امتلاك عضوية جيم للاشتراك في الألعاب القتالية. يمكن لولي الأمر تسجيل أطفاله وإدارة رصيد حصص كل طفل بشكل مستقل تمامًا.
              </p>
            </div>

            {/* Approved Martial Arts Programs (Kickboxing on top, Wushu Kung Fu underneath) + 4 Stacked Pillars + 2 Balanced Pricing Cards beside them */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Right Column (in RTL): Kickboxing -> Wushu Kung Fu -> 4 Stacked Pillars */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                {/* 2 Approved Sports Stacked Vertically: Kickboxing first, Wushu Kung Fu directly below it */}
                <div className="grid grid-cols-1 gap-4">
                  {[...sportsPrograms]
                    .sort((a, b) =>
                      a.nameEn.toLowerCase().includes('kickboxing')
                        ? -1
                        : b.nameEn.toLowerCase().includes('kickboxing')
                        ? 1
                        : 0
                    )
                    .map((prog) => (
                      <div
                        key={prog.id}
                        className="p-5 rounded-2xl bg-[#1B251E] border border-[#334238] space-y-2"
                      >
                        <div className="text-xs font-bold text-[#39A751]">{prog.nameEn}</div>
                        <h3 className="text-lg font-extrabold text-white">{prog.nameAr}</h3>
                        <p className="text-xs text-[#A6B5AA] leading-relaxed">{prog.descriptionAr}</p>
                      </div>
                    ))}
                </div>

                {/* 4 Approved Pillars Stacked Vertically One Under Another */}
                <div className="p-5 rounded-2xl bg-[#1B251E] border border-[#334238]">
                  <h3 className="text-base font-extrabold text-white mb-3.5">
                    ركائز التدريب القتالي في لايف جيم
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5">
                    {cmsContent.martialArtsBenefits.map((benefit, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2.5 p-3 rounded-xl bg-[#202A23] border border-[#334238]"
                      >
                        <Check className="w-4 h-4 text-[#39A751] shrink-0" />
                        <span className="text-sm font-bold text-white">{benefit}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Left Column (in RTL): Martial Arts Pricing Cards Side-by-Side with Dynamic Width (1, 2, 3, or max 4) */}
              <div
                className={`lg:col-span-7 grid gap-5 items-stretch ${
                  publishedSportsPlans.length === 1
                    ? 'grid-cols-1'
                    : publishedSportsPlans.length === 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : publishedSportsPlans.length === 3
                    ? 'grid-cols-1 md:grid-cols-3'
                    : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
                }`}
              >
                {publishedSportsPlans.map((spPlan) => {
                  const spOfferMode = spPlan.offerDisplayMode || 'range';
                  const spBonusDays = spPlan.BonusDays || 0;
                  const spAccessLine = spPlan.cardAccessText || spPlan.allowedSportsLabel;
                  const spShowAccess = spPlan.showAccessText !== false;
                  const spShowPause = spPlan.showPauseInfo !== false;

                  return (
                    <div
                      key={spPlan.id}
                      className="w-full h-full rounded-3xl bg-[#1B251E] border-2 border-[#39A751] p-6 sm:p-7 flex flex-col justify-between"
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#39A751] font-bold">
                          <span>الباقة المعتمدة للألعاب القتالية</span>
                          <span>{spPlan.ageGroupLabel}</span>
                        </div>

                        <h3 className="text-2xl font-black text-white leading-snug">{spPlan.name}</h3>

                        <div className="py-4 border-y border-[#334238] flex items-baseline gap-2.5 flex-wrap">
                          <span className="text-4xl font-black text-[#39A751] tabular-nums">
                            {spPlan.priceSar}
                          </span>
                          <span className="text-base font-bold text-white">ريال</span>
                          <span className="text-sm text-[#A6B5AA] line-through tabular-nums">
                            {spPlan.previousPriceSar} ريال
                          </span>
                        </div>

                        <div className="space-y-3 text-xs sm:text-sm text-[#A6B5AA]">
                          <div className="flex items-center justify-between gap-2 text-white font-bold">
                            <span>المدة المعتمدة:</span>
                            <span className="tabular-nums text-left">
                              {spPlan.durationMonths === 1
                                ? 'شهر واحد (1 شهر تقويمي)'
                                : `${spPlan.durationMonths} أشهر تقويمية`}
                              {spBonusDays > 0 ? (
                                <span className="text-[#39A751] font-extrabold">
                                  {' '}
                                  + {spBonusDays} يوم إضافي
                                </span>
                              ) : (
                                ''
                              )}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-white font-bold">
                            <span>رصيد الحصص للباقة:</span>
                            <span className="text-[#39A751] tabular-nums">
                              {spPlan.totalSessions} حصة
                            </span>
                          </div>
                          {spShowAccess && (
                            <div className="flex items-center justify-between gap-2">
                              <span>الرياضات / المحتوى:</span>
                              <span className="text-white font-semibold">{spAccessLine}</span>
                            </div>
                          )}
                          {spShowPause && (
                            <div className="flex items-center justify-between gap-2">
                              <span>إمكانية الإيقاف المؤقت:</span>
                              <span className="text-white font-semibold tabular-nums">
                                {spPlan.allowPause && spPlan.maxPauseCount > 0
                                  ? `${spPlan.maxPauseCount} مرات (${spPlan.maxPauseDaysTotal} يوم)`
                                  : 'غير متاح'}
                              </span>
                            </div>
                          )}
                          <p className="text-[11px] text-[#A6B5AA] pt-3 border-t border-[#334238]/60 leading-relaxed">
                            ملاحظة مهمة: {spPlan.totalSessions} حصة هي رصيد الباقة الإجمالي، وليست 12 حصة لكل رياضة على حدة.
                          </p>
                        </div>
                      </div>

                      <div className="pt-5 mt-5 border-t border-[#334238] space-y-3">
                        {/* Separated & Distinct Non-Overflowing Offer Period Banner */}
                        <OfferPeriodBadge
                          mode={spOfferMode}
                          startsAt={spPlan.offerStartsAt}
                          endsAt={spPlan.offerEndsAt}
                        />

                        <button
                          type="button"
                          onClick={() => {
                            setSubscriptionModalPlan({
                              category: 'martial_arts',
                              planId: spPlan.id,
                            });
                            if (!isCustomerAuthenticated) {
                              setAuthModalOpen(true);
                              pushToast('info', 'يرجى تسجيل الدخول أولاً لإتمام طلب الاشتراك');
                            }
                          }}
                          className="w-full py-3.5 px-4 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-xs sm:text-sm transition-colors"
                        >
                          اشترك الآن
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3 Visual Cards for Martial Arts */}
            <MartialArtsVisualGallery />
          </div>
        </section>

        {/* 4.6 CUSTOMER REVIEWS (آراء العملاء — تقييمات Google الحقيقية فقط عند توفر التكامل) */}
        <section id="reviews" className="py-14 border-b border-[#334238]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="p-6 sm:p-8 rounded-3xl bg-[#1B251E] border border-[#334238] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-bold text-[#39A751]">آراء العملاء وتقييمات Google</div>
                <h2 className="text-2xl font-black text-white">تقييمات Google Maps المعتمدة</h2>
                <p className="text-xs sm:text-sm text-[#A6B5AA] leading-relaxed">
                  التزامًا بسياسة الشفافية في نادي لايف جيم، لا نعرض أي تقييمات افتراضية أو غير موثقة. يتم عرض التقييمات الحقيقية مباشرة من Google Business Profile عند ربط معرف المكان المعتمد أو عبر صفحتنا على خرائط Google.
                </p>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  'لايف جيم الرياض حي النسيم شارع سعد بن أبي وقاص'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 rounded-xl bg-[#202A23] hover:bg-[#334238] border border-[#334238] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shrink-0"
              >
                <span>استعراض موقعنا وتقييمات Google Maps</span>
                <ExternalLink className="w-4 h-4 text-[#39A751]" />
              </a>
            </div>
          </div>
        </section>

        {/* 4.7 LOCATION & CONTACT (الموقع والتواصل) */}
        <section id="contact" className="py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              {/* Contact Information & Interactive Map Card */}
              <div className="lg:col-span-6 space-y-6">
                <div>
                  <div className="text-xs font-bold text-[#39A751] mb-2">تواصل معنا</div>
                  <h2 className="text-3xl font-black text-white">الموقع ومعلومات التواصل</h2>
                </div>

                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#1B251E] border border-[#334238] flex items-start gap-3.5">
                    <MapPin className="w-5 h-5 text-[#39A751] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs text-[#A6B5AA]">العنوان الرسمي</div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {cmsContent.addressText}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <a
                      href={`tel:${cmsContent.phoneLocal}`}
                      className="p-4 rounded-2xl bg-[#1B251E] hover:bg-[#202A23] border border-[#334238] flex items-center gap-3.5 transition-colors"
                    >
                      <Phone className="w-5 h-5 text-[#39A751] shrink-0" />
                      <div>
                        <div className="text-xs text-[#A6B5AA]">رقم الجوال</div>
                        <div className="text-base font-black text-white tabular-nums mt-0.5">
                          {cmsContent.phoneLocal}
                        </div>
                      </div>
                    </a>

                    <a
                      href={`https://wa.me/${cmsContent.whatsappE164.replace('+', '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-4 rounded-2xl bg-[#18261C] hover:bg-[#202A23] border border-[#39A751]/50 flex items-center gap-3.5 transition-colors"
                    >
                      <MessageCircle className="w-5 h-5 text-[#39A751] shrink-0" />
                      <div>
                        <div className="text-xs text-[#39A751] font-bold">واتساب مباشر</div>
                        <div dir="ltr" className="text-base font-black text-white tabular-nums mt-0.5">
                          {cmsContent.whatsappE164}
                        </div>
                      </div>
                    </a>
                  </div>

                  {/* Social Media Channels Bar */}
                  <div className="p-4 rounded-2xl bg-[#1B251E] border border-[#334238] space-y-2.5">
                    <div className="text-xs font-bold text-[#39A751]">
                      تابعنا وتواصل معنا عبر منصات التواصل الاجتماعي
                    </div>
                    <SocialMediaIconsBar showLabels />
                  </div>

                  {/* Interactive Map Preview */}
                  <div className="rounded-2xl overflow-hidden bg-[#1B251E] border border-[#334238] p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">خريطة الموقع — الرياض (حي النسيم)</span>
                      <span className="text-[#A6B5AA] tabular-nums">
                        {cmsContent.mapCoordinatesLat.toFixed(4)}° N, {cmsContent.mapCoordinatesLng.toFixed(4)}° E
                      </span>
                    </div>
                    <div className="h-44 rounded-xl bg-[#0A0D0B] border border-[#334238] relative flex flex-col items-center justify-center p-4 text-center">
                      <MapPin className="w-8 h-8 text-[#39A751] mb-2" />
                      <div className="text-sm font-bold text-white">
                        لايف جيم — شارع سعد بن أبي وقاص (بجوار أسواق العثيم)
                      </div>
                      <div className="text-xs text-[#A6B5AA] mt-1">حي النسيم، مدينة الرياض</div>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${cmsContent.mapCoordinatesLat},${cmsContent.mapCoordinatesLng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 px-4 py-1.5 rounded-lg bg-[#18261C] border border-[#39A751]/50 text-[#39A751] text-xs font-bold hover:bg-[#39A751] hover:text-[#0A0D0B] transition-colors"
                      >
                        فتح الاتجاهات في خرائط Google
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Contact Inquiry Form */}
              <div className="lg:col-span-6">
                <form
                  onSubmit={onContactSubmit}
                  className="p-6 sm:p-8 rounded-3xl bg-[#1B251E] border border-[#334238] space-y-4"
                >
                  <h3 className="text-xl font-black text-white">ارسل استفسارك</h3>
                  <p className="text-xs text-[#A6B5AA]">
                    أرسل استفسارك حول اشتراكات الجيم أو برامج الألعاب القتالية للأطفال والشباب وسيتواصل معك فريق الاستقبال.
                  </p>

                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-bold text-[#A6B5AA] mb-1">
                      الاسم الكامل
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={inqName}
                      onChange={(e) => setInqName(e.target.value)}
                      placeholder="أدخل اسمك الكامل"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-phone" className="block text-xs font-bold text-[#A6B5AA] mb-1">
                      رقم الجوال
                    </label>
                    <input
                      id="contact-phone"
                      dir="ltr"
                      type="tel"
                      required
                      value={inqPhone}
                      onChange={(e) => setInqPhone(e.target.value)}
                      placeholder="+9665XXXXXXXX"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none text-left tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-subject" className="block text-xs font-bold text-[#A6B5AA] mb-1">
                      موضوع الاستفسار
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      value={inqSubject}
                      onChange={(e) => setInqSubject(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-msg" className="block text-xs font-bold text-[#A6B5AA] mb-1">
                      رسالتك
                    </label>
                    <textarea
                      id="contact-msg"
                      rows={3}
                      required
                      value={inqMessage}
                      onChange={(e) => setInqMessage(e.target.value)}
                      placeholder="اكتب تفاصيل استفسارك هنا..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0D0B] border border-[#334238] focus:border-[#39A751] text-white text-sm focus:outline-none"
                    />
                  </div>

                  {inqSent && (
                    <div className="p-3 rounded-xl bg-[#18261C] border border-[#39A751]/50 text-xs text-[#39A751] font-bold">
                      شكرًا لتواصلك مع لايف جيم! تم تسجيل رسالتك في لوحة الإدارة.
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#39A751] hover:bg-[#2f8f44] text-[#0A0D0B] font-black text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال الاستفسار</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#0A0D0B] border-t border-[#334238] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-center justify-between gap-5 text-xs text-[#A6B5AA]">
          <LifeGymLogo variant="public" />
          <SocialMediaIconsBar />
          <div className="text-center">{cmsContent.addressText}</div>
          <div className="tabular-nums">
            جميع الحقوق محفوظة © {new Date().getFullYear()} LIFE GYM | لايف جيم
          </div>
        </div>
      </footer>
    </div>
  );
};
