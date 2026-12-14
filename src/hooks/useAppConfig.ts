import { useSyncExternalStore } from 'react';
import { doc } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { db } from '../firebase/config';
import { listenDoc } from '../lib/live';
import { CONFIG_DOC, DEFAULT_CONFIG, parseConfig, type AppConfig } from '../lib/appConfig';

const CACHE_KEY = 'appConfig';

type State = AppConfig & { ready: boolean };

/**
 * One value shared by every screen using the hook (the tabs layout and
 * `useAccess` both do), so they can't disagree for a moment on launch.
 */
let shared: State = { ...DEFAULT_CONFIG, ready: false };
let fromServer = false;
const subscribers = new Set<() => void>();
let users = 0;
let stop: (() => void) | null = null;

function publish(next: State) {
  shared = next;
  subscribers.forEach((fn) => fn());
}

/** Starts the cache read and the live listener once, for all users of the hook. */
function start() {
  AsyncStorage.getItem(CACHE_KEY)
    .then((raw) => {
      if (fromServer) return;
      publish({ ...(raw ? parseConfig(JSON.parse(raw)) : shared), ready: true });
    })
    .catch(() => {
      if (!fromServer) publish({ ...shared, ready: true });
    });
  const unsub = listenDoc(doc(db, ...CONFIG_DOC), (snap) => {
    // Offline, Firestore reports the doc as missing from its (empty) cache.
    // That isn't the server's answer: keep the saved value instead.
    if (snap.metadata.fromCache && !snap.exists()) return;
    fromServer = true;
    const next = parseConfig(snap.data());
    publish({ ...next, ready: true });
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next)).catch(() => {});
  });
  stop = unsub;
}

/**
 * Live app config (`src/lib/appConfig.ts`). Starts from the defaults, then the
 * last value seen on this phone (so a switched-on tab doesn't vanish offline or
 * flicker on launch), then the server's. `ready` turns true once the phone's
 * saved value has been read (or the server answered), so the tabs can wait
 * those few milliseconds instead of showing the defaults first.
 */
export function useAppConfig(): State {
  return useSyncExternalStore(subscribe, getShared);
}

function getShared(): State {
  return shared;
}

function subscribe(onChange: () => void): () => void {
  subscribers.add(onChange);
  if (users++ === 0) start();
  return () => {
    subscribers.delete(onChange);
    if (--users === 0) {
      stop?.();
      stop = null;
    }
  };
}
