import { useLayoutEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { B } from '@/src/benchmark/theme';
import { DEGREES_PER_REP, REPS_PER_TURN, VOICEOVER_STEP, angleAt, angleDelta, dialValue } from '@/src/lib/challenge';

const SIZE = 250;
const C = SIZE / 2;
/** The track the knob runs on. */
const R = 98;
const TRACK = 26;
/** The thin gold ring outside it: today's count against today's limit. */
const R_OUT = 119;
const LIMIT_RING = 6;

/**
 * Today's count, turned like a dial: clockwise adds, back takes away, one rep
 * per click and REPS_PER_TURN a turn whatever the limit, so a big catch-up is
 * just more turns, never a twitchier dial. It stops at 0 and at `limit`.
 * The knob sits where the count is, so letting go and touching again carries on.
 *
 * `onChange` fires on every rep while turning; `onRelease` when the finger
 * lifts (or VoiceOver changes it), which is when the screen saves.
 * VoiceOver: one adjustable control; swipe up or down for ±VOICEOVER_STEP.
 */
export function Dial({
  value,
  limit,
  label,
  onChange,
  onRelease,
  onDragging,
}: {
  value: number;
  limit: number;
  /** "Push-ups today". */
  label: string;
  onChange: (n: number) => void;
  onRelease: () => void;
  /** So the screen can stop scrolling while a finger is on the dial. */
  onDragging?: (on: boolean) => void;
}) {
  // The responder is made once; these refs give it the latest props.
  const props = useRef({ value, limit, onChange, onRelease, onDragging });
  useLayoutEffect(() => {
    props.current = { value, limit, onChange, onRelease, onDragging };
  });
  // `ox`, `oy`: the dial's top-left on screen, taken when the finger lands (page
  // position minus position in the dial), so moves outside the dial still read right.
  const drag = useRef<{ ox: number; oy: number; last: number; turned: number; start: number; shown: number } | null>(
    null,
  );

  const [pan] = useState(() => {
    const end = () => {
      if (!drag.current) return;
      const changed = drag.current.shown !== drag.current.start;
      drag.current = null;
      props.current.onDragging?.(false);
      if (changed) props.current.onRelease();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (e) => {
        const { locationX, locationY, pageX, pageY } = e.nativeEvent;
        const v = props.current.value;
        drag.current = {
          ox: pageX - locationX,
          oy: pageY - locationY,
          last: angleAt(locationX - C, locationY - C),
          turned: 0,
          start: v,
          shown: v,
        };
        props.current.onDragging?.(true);
      },
      onPanResponderMove: (e) => {
        const d = drag.current;
        if (!d) return;
        const { pageX, pageY } = e.nativeEvent;
        const a = angleAt(pageX - d.ox - C, pageY - d.oy - C);
        d.turned += angleDelta(d.last, a);
        d.last = a;
        const { limit: max } = props.current;
        // Don't bank turns past either end, so turning back starts counting at once.
        d.turned = Math.max(-d.start * DEGREES_PER_REP, Math.min((max - d.start) * DEGREES_PER_REP, d.turned));
        const next = dialValue(d.start, d.turned, max);
        if (next === d.shown) return;
        d.shown = next;
        props.current.onChange(next);
        if (next === 0 || next === max) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        else Haptics.selectionAsync().catch(() => {});
      },
      onPanResponderRelease: () => end(),
      onPanResponderTerminate: () => end(),
    });
  });

  const step = (by: number) => {
    const next = Math.max(0, Math.min(limit, value + by));
    if (next === value) return;
    onChange(next);
    onRelease();
  };

  const circ = 2 * Math.PI * R_OUT;
  const filled = limit > 0 ? Math.min(1, value / limit) : 0;
  const theta = ((value * DEGREES_PER_REP) % 360) * (Math.PI / 180);
  const knobX = C + R * Math.sin(theta);
  const knobY = C - R * Math.cos(theta);
  const notch = (2 * Math.PI * R) / REPS_PER_TURN;

  return (
    <View
      style={styles.dial}
      {...pan.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: limit, now: value, text: `${value} of ${limit}` }}
      accessibilityHint={`Swipe up or down to change by ${VOICEOVER_STEP}.`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? VOICEOVER_STEP : -VOICEOVER_STEP)}
    >
      {/* Children don't take touches, so the first touch's location is the dial's own. */}
      <Svg width={SIZE} height={SIZE} pointerEvents="none">
        <Circle cx={C} cy={C} r={R_OUT} stroke={B.greenSoft} strokeWidth={LIMIT_RING} fill="none" />
        {filled > 0 ? (
          <Circle
            cx={C}
            cy={C}
            r={R_OUT}
            stroke={B.gold}
            strokeWidth={LIMIT_RING}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${filled * circ} ${circ}`}
            transform={`rotate(-90 ${C} ${C})`}
          />
        ) : null}
        <Circle cx={C} cy={C} r={R} stroke={B.greenSoft} strokeWidth={TRACK} fill="none" />
        <Circle
          cx={C}
          cy={C}
          r={R}
          stroke={B.surface}
          strokeWidth={TRACK}
          fill="none"
          strokeDasharray={`2 ${notch - 2}`}
          transform={`rotate(-90.5 ${C} ${C})`}
        />
        <Circle cx={knobX} cy={knobY} r={16} fill={B.green} stroke={B.surface} strokeWidth={3} />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={styles.value}>{value}</Text>
        <Text style={styles.of}>of {limit} today</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dial: { width: SIZE, height: SIZE, alignSelf: 'center' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  value: { fontSize: 54, lineHeight: 60, fontWeight: '700', color: B.green, fontVariant: ['tabular-nums'] },
  of: { fontSize: 14, color: B.muted },
});
