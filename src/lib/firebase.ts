import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection to Firestore on boot as required by firebase-integration-rpc
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutFirebaseUser() {
  return signOut(auth);
}

/**
 * Syncs a verified customer profile to Firestore using strict schema compliance.
 */
export async function syncCustomerProfileToFirestore(profile: {
  uid: string;
  fullName: string;
  nationalId: string;
  email: string;
  phone: string;
  calendarType: 'gregorian' | 'hijri';
  birthDateOriginal: string;
  birthDateGregorian: string;
  emailVerified: boolean;
  accountStatus: 'pending_verification' | 'pending_setup' | 'active' | 'suspended';
}) {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const path = `customer_profiles/${profile.uid}`;
  try {
    await setDoc(doc(db, 'customer_profiles', profile.uid), {
      uid: profile.uid.slice(0, 128),
      fullName: profile.fullName.slice(0, 120),
      nationalId: profile.nationalId.slice(0, 10),
      email: profile.email.slice(0, 160),
      phone: profile.phone.slice(0, 13),
      calendarType: profile.calendarType,
      birthDateOriginal: profile.birthDateOriginal.slice(0, 10),
      birthDateGregorian: profile.birthDateGregorian.slice(0, 10),
      emailVerified: profile.emailVerified,
      accountStatus: profile.accountStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
