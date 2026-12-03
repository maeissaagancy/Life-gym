import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { auth } from '../lib/firebase.ts';
import { onAuthStateChanged } from 'firebase/auth';

export function GymEntryCard({ customerUid }: { customerUid: string }) {
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | undefined;
    let generation = 0;
    const clear = () => { generation++; clearTimeout(timer); controller?.abort(); setCode(''); setExpiresAt(0); };
    const refresh = async () => {
      clear();
      const current = generation;
      const user = auth.currentUser;
      if (!user || user.uid !== customerUid) { setError('يلزم تسجيل الدخول بحساب موثق مطابق للعضوية.'); return; }
      controller = new AbortController();
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/gym-entry/issue', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal: controller.signal });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!/^LG1\.[A-Za-z0-9_-]{43}$/.test(data.code) || !Number.isFinite(data.expiresAt) || data.expiresAt <= Date.now()) throw new Error();
        if (stopped || current !== generation) return;
        setCode(data.code); setExpiresAt(data.expiresAt); setNow(Date.now()); setError('');
        timer = setTimeout(refresh, Math.max(0, data.expiresAt - Date.now() - 1000));
      } catch {
        if (stopped || current !== generation) return;
        setError('تعذر إصدار رمز الدخول. تحقق من اشتراكك والاتصال بالإنترنت.');
        timer = setTimeout(refresh, 10000);
      }
    };
    const unsub = onAuthStateChanged(auth, () => { void refresh(); });
    const tick = setInterval(() => setNow(Date.now()), 500);
    return () => { stopped = true; generation++; clearTimeout(timer); clearInterval(tick); controller?.abort(); unsub(); };
  }, [customerUid]);
  const valid = code && expiresAt > now;
  return <section dir="rtl" className="rounded-2xl border border-[#334238] bg-[#18261C] p-5 text-center space-y-4">
    <h2 className="text-lg font-extrabold text-[#39A751]">بطاقة دخول الجيم</h2>
    {valid ? <><div className="inline-block rounded-xl bg-white p-4"><QRCodeSVG value={code} size={200} level="M" marginSize={4}/></div><p>اعرض الرمز لموظف الاستقبال</p><p aria-live="off" className="text-sm text-[#A6B5AA]">يتجدد خلال {Math.ceil((expiresAt-now)/1000)} ثانية</p></> : <p role="status" className="text-sm text-[#A6B5AA]">{error || 'جارٍ التحقق من العضوية...'}</p>}
    <p className="text-xs text-[#A6B5AA]">يتطلب اتصالاً بالإنترنت. لا تشارك رمز الدخول.</p>
  </section>;
}
