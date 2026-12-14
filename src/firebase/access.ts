import { doc, updateDoc } from 'firebase/firestore';
import { db } from './config';
import type { AccessKey } from '../lib/access';

/** Coaches only (the rules let members change their own profile, never `access`). */
export async function setAccess(uid: string, key: AccessKey, on: boolean): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { [`access.${key}`]: on });
}
