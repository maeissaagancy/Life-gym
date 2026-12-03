import { randomBytes, createHash } from 'node:crypto';

export type EntryMember = { uid: string; accountStatus: string; isArchived?: boolean };
export type EntryMembership = { id: string; customerUid: string; beneficiaryId: string; status: string; startDate: string; endDate: string };
export type EntryToken = { digest: string; uid: string; membershipId: string; expiresAt: number };
export type EntryRecord = { uid: string; membershipId: string; staffUid: string; enteredAt: number };

// Implement using authoritative storage and authenticated identities only.
// consume must atomically recheck eligibility, expiry and unused status, then
// mark the token consumed and insert the independent gym entry record.
export interface GymEntryStore {
  getMember(uid: string): Promise<EntryMember | null>;
  getMembership(uid: string): Promise<EntryMembership | null>;
  putToken(token: EntryToken): Promise<void>;
  consume(digest: string, staffUid: string, now: number): Promise<EntryRecord | null>;
}
export type VerifiedActor = { uid: string; kind: 'member' | 'staff'; canRecordAttendance: boolean };
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
export function eligible(member: EntryMember | null, membership: EntryMembership | null, now: number): boolean {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(now));
  const date = ['year','month','day'].map(k => today.find(p => p.type === k)?.value).join('-');
  return !!member && !!membership && member.accountStatus === 'active' && !member.isArchived &&
    membership.customerUid === member.uid && membership.beneficiaryId === member.uid &&
    membership.status === 'active' && /^\d{4}-\d{2}-\d{2}$/.test(membership.startDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(membership.endDate) && membership.startDate <= date && date <= membership.endDate;
}
export async function issueGymEntry(store: GymEntryStore, actor: VerifiedActor) {
  if (actor.kind !== 'member' || !actor.uid) throw new Error('Unauthorized');
  const now = Date.now();
  const member = await store.getMember(actor.uid);
  const membership = await store.getMembership(actor.uid);
  if (!eligible(member, membership, now) || member?.uid !== actor.uid || !membership) throw new Error('Membership unavailable');
  const token = randomBytes(32).toString('base64url');
  const expiresAt = now + 30_000;
  await store.putToken({ digest: digest(token), uid: actor.uid, membershipId: membership.id, expiresAt });
  return { code: 'LG1.' + token, expiresAt };
}
export async function redeemGymEntry(store: GymEntryStore, actor: VerifiedActor, code: string) {
  if (actor.kind !== 'staff' || !actor.uid || !actor.canRecordAttendance) throw new Error('Unauthorized');
  if (!/^LG1\.[A-Za-z0-9_-]{43}$/.test(code)) throw new Error('Invalid code');
  const entry = await store.consume(digest(code.slice(4)), actor.uid, Date.now());
  if (!entry) throw new Error('Entry rejected');
  return entry;
}
