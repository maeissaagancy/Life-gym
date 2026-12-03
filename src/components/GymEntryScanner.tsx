import { useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import { auth } from '../lib/firebase.ts';

export function GymEntryScanner({ staffUid }: { staffUid?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<IScannerControls | null>(null);
  const busy = useRef(false);
  const generation = useRef(0);
  const mounted = useRef(true);
  const [code, setCode] = useState('');
  const [camera, setCamera] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  function stop() {
    generation.current++;
    controls.current?.stop();
    controls.current = null;
    const stream = video.current?.srcObject;
    if (stream instanceof MediaStream) stream.getTracks().forEach(t => t.stop());
    if (video.current) video.current.srcObject = null;
    setCamera(false);
  }
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; generation.current++; controls.current?.stop(); };
  }, []);
  async function submit(raw: string) {
    if (busy.current) return;
    const value = raw.trim();
    if (!/^LG1\.[A-Za-z0-9_-]{43}$/.test(value)) { setResult({ok:false,text:'رمز غير صالح'}); return; }
    busy.current = true; setPending(true); stop(); setResult(null);
    try {
      const user = auth.currentUser;
      if (!staffUid || !user || user.uid !== staffUid) throw new Error();
      const token = await user.getIdToken();
      const response = await fetch('/api/gym-entry/redeem', {method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({code:value}),cache:'no-store'});
      const data = await response.json();
      if (!response.ok || data.ok !== true) throw new Error();
      if (mounted.current) setResult({ok:true,text:'تم تسجيل دخول الجيم بنجاح'});
    } catch {
      if (mounted.current) setResult({ok:false,text:'لم يتم تسجيل الدخول. تحقق من الصلاحيات والرمز والاتصال.'});
    } finally {
      busy.current = false;
      if (mounted.current) { setPending(false); setCode(''); }
    }
  }
  async function start() {
    stop(); setResult(null); setCamera(true);
    const current = generation.current;
    try {
      if (!video.current) throw new Error();
      const reader = new BrowserQRCodeReader();
      const scanner = await reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}},audio:false},video.current,(decoded,_error,control)=>{
        if (decoded && mounted.current && current === generation.current && !busy.current) {
          control.stop(); void submit(decoded.getText());
        }
      });
      if (!mounted.current || current !== generation.current) scanner.stop();
      else controls.current = scanner;
    } catch {
      if (mounted.current && current === generation.current) { stop(); setResult({ok:false,text:'تعذر تشغيل الكاميرا. استخدم قارئ QR الخارجي.'}); }
    }
  }
  return <section dir="rtl" className="rounded-2xl bg-[#1B251E] border border-[#334238] p-4 space-y-3">
    <h2 className="font-black text-[#39A751]">تسجيل دخول الجيم</h2>
    <p className="text-xs text-[#A6B5AA]">امسح بطاقة العضوية الرقمية. لا يتم خصم حصص الألعاب القتالية.</p>
    <video ref={video} muted playsInline className={camera?'w-full max-w-sm rounded-xl':'hidden'}/>
    <button type="button" disabled={pending} onClick={()=>camera?stop():void start()} className="rounded-xl bg-[#18261C] border border-[#39A751] px-4 py-2">{camera?'إيقاف الكاميرا':'مسح بالكاميرا'}</button>
    <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void submit(code);}}>
      <input dir="ltr" aria-label="رمز الدخول" autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} className="min-w-0 flex-1 rounded-xl bg-[#0A0D0B] border border-[#334238] p-2" placeholder="QR code"/>
      <button disabled={pending || !code.trim()} className="rounded-xl bg-[#39A751] text-black px-4 py-2 font-bold">تحقق</button>
    </form>
    {pending && <p role="status">جارٍ التحقق...</p>}
    {result && <p role="status" className={result.ok?'text-[#39A751]':'text-red-400'}>{result.text}</p>}
  </section>;
}
