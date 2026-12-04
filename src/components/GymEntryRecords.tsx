import { useEffect, useState } from 'react';
import { auth } from '../lib/firebase.ts';
import { onAuthStateChanged } from 'firebase/auth';
type RecordRow = {id:string;uid:string;membershipId:string;staffUid:string;enteredAt:number};
export function GymEntryRecords({staffUid}:{staffUid?:string}) {
  const [rows,setRows]=useState<RecordRow[]>([]);
  const [status,setStatus]=useState('اضغط لتحديث سجل الدخول');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let alive=true;
    let seq=0;
    const unsub=onAuthStateChanged(auth,user=>{
      const n=++seq;
      setRows([]);
      if (!user || user.uid!==staffUid) {setStatus('يلزم تسجيل الدخول بحساب موظف موثق');return;}
      setStatus('جارٍ تحميل السجل...');
      void (async()=>{
        try {
          const token=await user.getIdToken();
          const res=await fetch('/api/gym-entry/records',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
          const data=await res.json();
          if(!res.ok || !Array.isArray(data.records)) throw new Error();
          if(alive && n===seq){setRows(data.records);setStatus(data.records.length?'':'لا توجد عمليات دخول مسجلة');}
        }catch{if(alive && n===seq)setStatus('تعذر تحميل سجل الدخول');}
      })();
    });
    return ()=>{alive=false;unsub();};
  },[staffUid,revision]);
  return <section className="rounded-2xl bg-[#1B251E] border border-[#334238] p-4 space-y-3">
    <div className="flex items-center justify-between gap-2"><h2 className="font-black">سجل دخول الجيم — آخر 100 عملية</h2><button type="button" onClick={()=>setRevision(v=>v+1)} className="text-[#39A751] font-bold">تحديث</button></div>
    {status && <p role="status" className="text-sm text-[#A6B5AA]">{status}</p>}
    <div className="overflow-x-auto max-h-72"><table className="w-full text-sm text-right"><thead><tr><th>معرف المشترك</th><th>العضوية</th><th>الموظف</th><th>وقت الدخول</th></tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t border-[#334238]"><td className="p-2">{r.uid}</td><td>{r.membershipId}</td><td>{r.staffUid}</td><td>{new Date(r.enteredAt).toLocaleString('ar-SA',{timeZone:'Asia/Riyadh',calendar:'gregory'})}</td></tr>)}</tbody></table></div>
  </section>;
}
