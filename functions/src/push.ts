import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';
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
          await db.doc(`users/${uid}`).update({ expoPushToken: null }).catch(() => undefined);
        }
      }
    }),
  );
}

export async function targetsForAllApproved(excludeUid?: string): Promise<PushTarget[]> {
  const snap = await db
    .collection('users')
    .where('status', '==', 'approved')
    .where('notificationsEnabled', '==', true)
    .get();
  const out: PushTarget[] = [];
  for (const d of snap.docs) {
    const data = d.data() as { expoPushToken?: string };
    if (d.id === excludeUid) continue;
    if (data.expoPushToken) out.push({ token: data.expoPushToken, uid: d.id });
  }
  return out;
}

/** Approved members with notifications on and the Challenge switch on (coaches always). */
export async function targetsForChallenge(): Promise<PushTarget[]> {
  // Until `CHALLENGES` in config/app is "everyone" (src/lib/appConfig.ts),
  // challenges are coaches-only, so only coaches get the push.
  const config = await db.doc('config/app').get();
  const released = config.get('CHALLENGES') === 'everyone';
  const snap = await db
    .collection('users')
    .where('status', '==', 'approved')
    .where('notificationsEnabled', '==', true)
    .get();
  const out: PushTarget[] = [];
  for (const d of snap.docs) {
    const data = d.data() as { expoPushToken?: string; isAdmin?: boolean; access?: { challenge?: boolean } };
    if (!data.isAdmin && (!released || data.access?.challenge === false)) continue;
    if (data.expoPushToken) out.push({ token: data.expoPushToken, uid: d.id });
  }
  return out;
}

export async function targetsForAdmins(excludeUid?: string): Promise<PushTarget[]> {
  const snap = await db.collection('users').where('isAdmin', '==', true).get();
  const out: PushTarget[] = [];
  for (const d of snap.docs) {
    if (d.id === excludeUid) continue;
    const data = d.data() as { expoPushToken?: string; notificationsEnabled?: boolean };
    if (data.notificationsEnabled === false) continue;
    if (data.expoPushToken) out.push({ token: data.expoPushToken, uid: d.id });
  }
  return out;
}

export async function targetForUser(uid: string): Promise<PushTarget[]> {
  const d = await db.doc(`users/${uid}`).get();
  const data = d.data() as { expoPushToken?: string; notificationsEnabled?: boolean } | undefined;
  if (!data?.expoPushToken) return [];
  if (data.notificationsEnabled === false) return [];
  return [{ token: data.expoPushToken, uid }];
}
