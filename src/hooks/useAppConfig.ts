import { useEffect, useState } from 'react';
import { doc } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { db } from '../firebase/config';
import { listenDoc } from '../lib/live';
import { CONFIG_DOC, DEFAULT_CONFIG, parseConfig, type AppConfig } from '../lib/appConfig';

const CACHE_KEY = 'appConfig';

/**
 * Live app config (`src/lib/appConfig.ts`). Starts from the defaults, then the
 * last value seen on this phone (so a switched-on tab doesn't vanish offline or
 * flicker on launch), then the server's.
 */
export function useAppConfig(): AppConfig {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    let alive = true;
    let fromServer = false;
    AsyncStorage.getItem(CACHE_KEY)
      .then((raw) => {
        if (alive && !fromServer && raw) setConfig(parseConfig(JSON.parse(raw)));
      })
      .catch(() => {});
    const unsub = listenDoc(doc(db, ...CONFIG_DOC), (snap) => {
      // Offline, Firestore reports the doc as missing from its (empty) cache.
      // That isn't the server's answer: keep the saved value instead.
      if (snap.metadata.fromCache && !snap.exists()) return;
      fromServer = true;
      const next = parseConfig(snap.data());
      setConfig(next);
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next)).catch(() => {});
    });
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  return config;
}
