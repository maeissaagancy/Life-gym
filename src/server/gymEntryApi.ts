import type { IncomingMessage, ServerResponse } from 'node:http';
import { getAuth } from 'firebase-admin/auth';
import type { App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { FirestoreGymEntryStore } from './gymEntryFirestore.ts';
import { issueGymEntry, redeemGymEntry } from './gymEntry.ts';

export function createGymEntryApi(app: App, databaseId: string) {
  const db = getFirestore(app, databaseId);
  const store = new FirestoreGymEntryStore(db);
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = (req.url || '').split('?')[0];
    if (!['/api/gym-entry/issue', '/api/gym-entry/redeem', '/api/gym-entry/records'].includes(path)) return next();
    const reply = (status: number, data: unknown) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(data));
    };
    if (req.method !== (path.endsWith('/records') ? 'GET' : 'POST')) return reply(405, { error: 'Method not allowed' });
    const bearer = /^Bearer ([^\s]+)$/.exec(req.headers.authorization || '');
    if (!bearer) return reply(401, { error: 'Authentication required' });
    let uid: string;
    try {
      const identity = await getAuth(app).verifyIdToken(bearer[1], true);
      if (!identity.email_verified) return reply(403, { error: 'Verified account required' });
      uid = identity.uid;
    } catch {
      return reply(401, { error: 'Invalid session' });
    }
    try {
      if (path.endsWith('/issue')) {
        const result = await issueGymEntry(store, { uid, kind: 'member', canRecordAttendance: false });
        return reply(200, result);
      }
      const staff = await db.collection('gym_entry_staff').doc(uid).get();
      if (!staff.exists || staff.data()?.active !== true || staff.data()?.canRecordAttendance !== true)
        return reply(403, { error: 'Attendance permission required' });
      if (path.endsWith('/records')) {
        const records = await db.collection('gym_entry_records').orderBy('enteredAt','desc').limit(100).get();
        return reply(200, {ok:true, records:records.docs.map(d => ({id:d.id, uid:d.data().uid, membershipId:d.data().membershipId, staffUid:d.data().staffUid, enteredAt:d.data().enteredAt}))});
      }
      let raw = '';
      for await (const chunk of req) {
        raw += chunk.toString();
        if (raw.length > 1024) return reply(413, { error: 'Payload too large' });
      }
      let body: { code?: unknown };
      try { body = JSON.parse(raw); } catch { return reply(400, { error: 'Invalid request' }); }
      if (!body || typeof body.code !== 'string') return reply(400, { error: 'Invalid code' });
      const entry = await redeemGymEntry(store, { uid, kind: 'staff', canRecordAttendance: true }, body.code);
      return reply(200, { ok: true, entry });
    } catch {
      return reply(403, { error: 'Gym entry unavailable or rejected' });
    }
  };
}
