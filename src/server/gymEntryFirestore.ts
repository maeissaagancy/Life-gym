import { getFirestore, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { eligible, type GymEntryStore, type EntryMember, type EntryMembership, type EntryToken, type EntryRecord } from './gymEntry.ts';

// Server-only adapter. Pass an initialized Admin SDK database for the correct project.
// Membership and identity documents must be maintained by trusted server/admin writes.
export class FirestoreGymEntryStore implements GymEntryStore {
  constructor(private readonly db: Firestore = getFirestore()) {}
  async getMember(uid: string): Promise<EntryMember | null> {
    const doc = await this.db.collection('customer_profiles').doc(uid).get();
    return doc.exists ? { ...doc.data(), uid: doc.id } as EntryMember : null;
  }
  async getMembership(uid: string): Promise<EntryMembership | null> {
    const result = await this.db.collection('gym_memberships').where('customerUid', '==', uid).get();
    const member = await this.getMember(uid);
    return result.docs.map(d => ({ ...d.data(), id: d.id } as EntryMembership))
      .find(m => eligible(member, m, Date.now())) ?? null;
  }
  async putToken(token: EntryToken): Promise<void> {
    await this.db.collection('gym_entry_tokens').doc(token.digest).create({
      ...token, purgeAt: Timestamp.fromMillis(token.expiresAt + 86400000), consumed: false
    });
  }
  async consume(digest: string, staffUid: string, now: number): Promise<EntryRecord | null> {
    const ref = this.db.collection('gym_entry_tokens').doc(digest);
    return this.db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const token = snap.data();
      if (!token || token.consumed !== false || typeof token.expiresAt !== 'number' || token.expiresAt <= now) return null;
      if (typeof token.uid !== 'string' || typeof token.membershipId !== 'string') return null;
      const member = await tx.get(this.db.collection('customer_profiles').doc(token.uid));
      const membership = await tx.get(this.db.collection('gym_memberships').doc(token.membershipId));
      const staff = await tx.get(this.db.collection('gym_entry_staff').doc(staffUid));
      const checkedAt = Date.now();
      if (!staff.exists || staff.data()?.active !== true || staff.data()?.canRecordAttendance !== true ||
          token.expiresAt <= checkedAt || !member.exists || !membership.exists ||
          !eligible({ ...member.data(), uid: member.id } as EntryMember,
            { ...membership.data(), id: membership.id } as EntryMembership, checkedAt)) return null;
      const entry = { uid: token.uid, membershipId: token.membershipId, staffUid, enteredAt: checkedAt };
      tx.update(ref, { consumed: true, consumedAt: checkedAt });
      tx.create(this.db.collection('gym_entry_records').doc(digest), entry);
      return entry;
    });
  }
}
