import { beginLogin,verifyStaffMfa } from './lib/sessionClient.ts';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect,useState } from 'react';
import { LifeGymProvider, useLifeGym } from './context/LifeGymContext.tsx';
import { PublicWebsite } from './components/PublicWebsite.tsx';
import { CustomerPortal } from './components/CustomerPortal.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AuthAndSubscriptionModals } from './components/AuthAndSubscriptionModals.tsx';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const StaffLogin:React.FC=()=>{
 const {loadStaffSession,setViewMode}=useLifeGym();
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[challenge,setChallenge]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const submit=async(e:React.FormEvent)=>{
 e.preventDefault();if(busy)return;setBusy(true);setError('');
 try{
 if(challenge){const actor=await verifyStaffMfa(challenge,code);await loadStaffSession(actor.uid);}
 else{const result=await beginLogin(email,password);setPassword('');if(result.status!=='mfa')throw new Error('Staff MFA required');setChallenge(result.challengeId);}
 }catch{setError('تعذر تسجيل الدخول أو التحقق. حاول مرة أخرى.');}
 finally{setBusy(false);}
 };
 const inputClass='w-full rounded-xl bg-[#0A0D0B] border border-[#334238] p-3 text-white';
 return <div className="min-h-screen flex items-center justify-center p-4"><form onSubmit={submit} className="w-full max-w-md rounded-3xl bg-[#1B251E] border border-[#334238] p-6 space-y-4">
 <h1 className="text-xl font-black">دخول إدارة LIFE GYM</h1>
 {challenge?<><label htmlFor="staff-code">رمز التحقق المرسل إلى بريدك</label><input id="staff-code" className={inputClass} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value)}/></>:<><label htmlFor="staff-email">البريد الإلكتروني</label><input id="staff-email" className={inputClass} type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/><label htmlFor="staff-password">كلمة المرور</label><input id="staff-password" className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></>}
 {error&&<p role="alert" className="text-red-300 text-sm">{error}</p>}
 <button disabled={busy} className="w-full rounded-xl bg-[#39A751] text-[#0A0D0B] font-bold p-3">{busy?'جاري التحقق':challenge?'تأكيد الرمز':'تسجيل الدخول'}</button>
 <button type="button" className="text-sm text-[#A6B5AA]" onClick={()=>challenge?(setChallenge(''),setCode('')):setViewMode('public')}>عودة</button>
 </form></div>;
};

const MainRouter: React.FC = () => {
  const { viewMode, setViewMode, isCustomerAuthenticated, staffSessionVerified, toasts, dismissToast } = useLifeGym();
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('member-app') === '1') setViewMode('portal');
  }, [setViewMode]);
  useEffect(() => {
    if (viewMode !== 'portal') return;
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/member.webmanifest';
    document.head.appendChild(link);
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/member-sw.js').catch(console.warn);
    }
    return () => link.remove();
  }, [viewMode]);

  return (
    <div dir="rtl" className="min-h-screen bg-[#0A0D0B] text-white font-['Tajawal',sans-serif]">
      {/* Global Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 flex flex-col gap-2 max-w-md w-full px-4 pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto p-4 rounded-2xl border shadow-2xl flex items-start justify-between gap-3 ${
                t.type === 'success'
                  ? 'bg-[#18261C] border-[#39A751] text-white'
                  : t.type === 'error'
                  ? 'bg-red-950/95 border-red-500/60 text-white'
                  : 'bg-[#1B251E] border-[#334238] text-white'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {t.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#39A751] shrink-0 mt-0.5" />
                ) : t.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-[#39A751] shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-extrabold">{t.title}</div>
                  {t.description && (
                    <div className="text-[11px] text-[#A6B5AA] mt-0.5">{t.description}</div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="إغلاق الإشعار"
                className="text-[#A6B5AA] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {(viewMode === 'public' || (viewMode === 'portal' && !isCustomerAuthenticated)) && (
        <PublicWebsite />
      )}
      {viewMode === 'portal' && isCustomerAuthenticated && <CustomerPortal />}
      {viewMode === 'admin' && (staffSessionVerified ? <AdminDashboard /> : <StaffLogin />)}

      <AuthAndSubscriptionModals />
    </div>
  );
};

export default function App() {
  return (
    <LifeGymProvider>
      <MainRouter />
    </LifeGymProvider>
  );
}
