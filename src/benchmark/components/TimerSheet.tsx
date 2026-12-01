import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { BottomSheet } from './BottomSheet';
import { AppButton } from '@/src/components/AppButton';
import { B } from '../theme';
import {
  beepBetween,
  countdownAt,
  countdownBeeps,
  formatSeconds,
  formatStopwatch,
  stopwatchSeconds,
  type Beep,
  type TimerKind,
} from '@/src/lib/timer';

const TICK_MS = 100;
const KEEP_AWAKE_TAG = 'benchmark-timer';

type Sounds = { play: (b: Beep) => void; release: () => void };

/**
 * Sound and keep-awake are native modules, loaded only when the timer starts,
 * so a build without them breaks only the beeps, not the screen.
 */
async function loadSounds(): Promise<Sounds | null> {
  try {
    const audio = await import('expo-audio');
    await audio.setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    const short = audio.createAudioPlayer(require('../../../assets/sounds/beep.wav'));
    const long = audio.createAudioPlayer(require('../../../assets/sounds/beep-long.wav'));
    return {
      play: (b) => {
        const p = b === 'long' ? long : short;
        p.seekTo(0)
          .then(() => p.play())
          .catch(() => {});
      },
      release: () => {
        short.remove();
        long.remove();
      },
    };
  } catch {
    return null;
  }
}

async function keepAwake(on: boolean) {
  try {
    const ka = await import('expo-keep-awake');
    if (on) await ka.activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    else await ka.deactivateKeepAwake(KEEP_AWAKE_TAG);
  } catch {
    // Only means the screen may dim.
  }
}

/**
 * A stopwatch (holds: plank, dead hang, wall sits) or a countdown with a
 * 3-2-1 lead-in (the 1-minute sled), in a bottom sheet over the benchmark.
 * The stopwatch hands its time back with `onResult`; the countdown asks for
 * the result with `onEnter` when it ends.
 */
export function TimerSheet({
  visible,
  title,
  timer,
  onClose,
  onResult,
  onEnter,
}: {
  visible: boolean;
  title: string;
  timer: TimerKind | null;
  onClose: () => void;
  onResult?: (seconds: number) => void;
  onEnter?: () => void;
}) {
  const [startAt, setStartAt] = useState<number | null>(null);
  const [stoppedMs, setStoppedMs] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const sounds = useRef<Sounds | null>(null);
  const lastTick = useRef(0);

  const t = timer;

  const running = startAt !== null && stoppedMs === null;
  const elapsed = stoppedMs ?? (startAt !== null ? now - startAt : 0);
  const countdown = t?.kind === 'countdown' ? countdownAt(elapsed, t.seconds) : null;

  const countdownSecs = t?.kind === 'countdown' ? t.seconds : null;
  useEffect(() => {
    if (!running) return;
    const schedule = countdownSecs !== null ? countdownBeeps(countdownSecs) : [];
    const id = setInterval(() => {
      const at = Date.now();
      const ms = at - startAt!;
      const beep = beepBetween(schedule, lastTick.current, ms);
      lastTick.current = ms;
      if (beep) {
        sounds.current?.play(beep);
        if (beep === 'long') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      setNow(at);
      if (countdownSecs !== null && countdownAt(ms, countdownSecs).phase === 'done') setStoppedMs(ms);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [running, startAt, countdownSecs]);

  // The screen stays on only while the clock runs.
  useEffect(() => {
    if (!running) return;
    void keepAwake(true);
    return () => void keepAwake(false);
  }, [running]);

  useEffect(() => () => sounds.current?.release(), []);

  // Every way out resets the clock and lets go of the sounds.
  const leave = (then?: () => void) => () => {
    setStartAt(null);
    setStoppedMs(null);
    sounds.current?.release();
    sounds.current = null;
    then?.();
  };

  const start = async () => {
    if (!sounds.current && t?.kind === 'countdown') sounds.current = await loadSounds();
    const at = Date.now();
    lastTick.current = 0;
    setNow(at);
    setStoppedMs(null);
    setStartAt(at);
    if (t?.kind === 'countdown') {
      sounds.current?.play('short');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };
  const stop = () => setStoppedMs(Date.now() - startAt!);
  const reset = () => {
    setStartAt(null);
    setStoppedMs(null);
  };

  let big: string;
  let caption: string;
  if (t?.kind === 'countdown') {
    if (startAt === null) {
      big = formatSeconds(t.seconds);
      caption = 'Press Start. You get 3 seconds to get ready.';
    } else if (countdown?.phase === 'ready') {
      big = String(countdown.left);
      caption = running ? 'Get ready…' : 'Stopped.';
    } else if (countdown?.phase === 'running') {
      // `elapsed` is frozen at the stop, so this is where it was stopped.
      big = formatSeconds(countdown.left);
      caption = running ? 'Go!' : 'Stopped early.';
    } else {
      big = '0:00';
      caption = 'Time! Enter what you did.';
    }
  } else {
    big = formatStopwatch(elapsed);
    caption = startAt === null ? 'Press Start when you’re in position.' : running ? 'Press Stop when you come out of it.' : '';
  }
  const finished = t?.kind === 'countdown' && countdown?.phase === 'done';
  const secs = stopwatchSeconds(elapsed);

  return (
    <BottomSheet
      visible={visible}
      // A stray tap outside the sheet mustn't end a plank: Stop first.
      onClose={running ? () => {} : leave(onClose)}
      title={title}
      subtitle={t?.kind === 'countdown' ? `${formatSeconds(t.seconds)} timer` : 'Stopwatch'}
      scroll={false}
      footer={
        <View style={styles.buttons}>
          {startAt === null ? (
            <AppButton style={styles.btn} onPress={() => void start()}>
              Start
            </AppButton>
          ) : running ? (
            <AppButton style={styles.btn} tone="danger" onPress={stop}>
              Stop
            </AppButton>
          ) : (
            <>
              <AppButton variant="secondary" style={styles.btn} onPress={reset}>
                Reset
              </AppButton>
              {t?.kind === 'stopwatch' && onResult ? (
                <AppButton style={styles.btn} disabled={secs === 0} onPress={leave(() => onResult(secs))}>
                  {`Use ${formatSeconds(secs)}`}
                </AppButton>
              ) : finished && onEnter ? (
                <AppButton style={styles.btn} onPress={leave(onEnter)}>
                  Enter result
                </AppButton>
              ) : null}
            </>
          )}
        </View>
      }
    >
      <View style={styles.face}>
        <Text
          style={[styles.big, countdown?.phase === 'ready' && { color: B.goldText }]}
          accessibilityRole="timer"
          accessibilityLiveRegion="polite"
        >
          {big}
        </Text>
        {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  face: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  big: { fontSize: 72, fontWeight: '700', color: B.text, fontVariant: ['tabular-nums'] },
  caption: { fontSize: 16, color: B.muted, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 8 },
  btn: { flex: 1 },
});
