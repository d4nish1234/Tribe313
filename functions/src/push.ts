import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';
import type { DocumentSnapshot } from 'firebase-admin/firestore';
import { db } from './lib/admin';

const expo = new Expo();

export type PushTarget = { token: string; uid: string };

export async function sendPushes(
  targets: PushTarget[],
  payload: { title: string; body: string; data?: Record<string, unknown> },
): Promise<void> {
  // One push per phone, even if its token is on two accounts. `targets` is
  // replaced so its order matches the tickets for the cleanup below.
  const seen = new Set<string>();
  targets = targets.filter((t) => {
    if (!Expo.isExpoPushToken(t.token) || seen.has(t.token)) return false;
    seen.add(t.token);
    return true;
  });
  const messages: ExpoPushMessage[] = targets.map((t) => ({
    to: t.token,
    sound: 'default',
    title: payload.title,
    body: payload.body,
    data: payload.data ?? {},
  }));

  const chunks = expo.chunkPushNotifications(messages);
  const tickets: ExpoPushTicket[] = [];
  for (const chunk of chunks) {
    try {
      const t = await expo.sendPushNotificationsAsync(chunk);
      tickets.push(...t);
    } catch (e) {
      console.error('expo push error', e);
    }
  }

  // best-effort cleanup of DeviceNotRegistered tokens
  await Promise.all(
    tickets.map(async (ticket, i) => {
      if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
        const uid = targets[i]?.uid;
        if (uid) {
          await db.doc(`userPrivate/${uid}`).update({ expoPushToken: null }).catch(() => undefined);
        }
      }
    }),
  );
}

/**
 * The phones of these people (`users` docs), from their private docs. Someone
 * whose details haven't been moved yet (users/privateData.ts) still has the
 * token on the `users` doc.
 */
async function phonesOf(users: DocumentSnapshot[]): Promise<PushTarget[]> {
  if (!users.length) return [];
  const priv = await db.getAll(...users.map((d) => db.doc(`userPrivate/${d.id}`)), { fieldMask: ['expoPushToken'] });
  return users.flatMap((d, i) => {
    const token = priv[i].get('expoPushToken') ?? d.get('expoPushToken');
    return token ? [{ token, uid: d.id }] : [];
  });
}

const approvedWithPushes = () =>
  db.collection('users').where('status', '==', 'approved').where('notificationsEnabled', '==', true).get();

export async function targetsForAllApproved(excludeUid?: string): Promise<PushTarget[]> {
  const snap = await approvedWithPushes();
  return phonesOf(snap.docs.filter((d) => d.id !== excludeUid));
}

/** Approved members with notifications on and the Challenge switch on (coaches always). */
export async function targetsForChallenge(): Promise<PushTarget[]> {
  // Until `CHALLENGES` in config/app is "everyone" (src/lib/appConfig.ts),
  // challenges are coaches-only, so only coaches get the push.
  const config = await db.doc('config/app').get();
  const released = config.get('CHALLENGES') === 'everyone';
  const snap = await approvedWithPushes();
  return phonesOf(
    snap.docs.filter((d) => d.get('isAdmin') || (released && d.get('access')?.challenge !== false)),
  );
}

export async function targetsForAdmins(excludeUid?: string): Promise<PushTarget[]> {
  const snap = await db.collection('users').where('isAdmin', '==', true).get();
  return phonesOf(snap.docs.filter((d) => d.id !== excludeUid && d.get('notificationsEnabled') !== false));
}

export async function targetForUser(uid: string): Promise<PushTarget[]> {
  const d = await db.doc(`users/${uid}`).get();
  return d.exists && d.get('notificationsEnabled') !== false ? phonesOf([d]) : [];
}
