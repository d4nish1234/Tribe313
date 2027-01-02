import { FieldValue } from 'firebase-admin/firestore';
import type { UserRecord } from 'firebase-admin/auth';
import { authAdmin, db } from '../lib/admin';
import { adminEmails } from '../lib/config';

/**
 * Makes someone on ADMIN_ALLOWLIST a coach, once they've proved the email is
 * theirs. Until then anyone could sign up with it. Returns whether it did.
 */
export async function grantIfAllowlisted(
  user: Pick<UserRecord, 'uid' | 'email' | 'emailVerified'>,
): Promise<boolean> {
  if (!user.emailVerified || !user.email || !adminEmails().includes(user.email.toLowerCase())) return false;
  await authAdmin.setCustomUserClaims(user.uid, { admin: true });
  await db.doc(`users/${user.uid}`).update({
    status: 'approved',
    isAdmin: true,
    isSeedAdmin: true,
    updatedAt: FieldValue.serverTimestamp(),
  });
  return true;
}
