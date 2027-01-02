import { Pressable, StyleSheet, View, type ColorValue } from 'react-native';
import { Icon } from 'react-native-paper';
import { HeaderTitle } from 'expo-router/react-navigation';
import { palette } from '@/src/theme';
import { GUIDES, type GuideTopic } from './guides';
import { showGuide } from './GuideHost';

/** What both the tabs and the stack pass to `headerTitle`. */
type TitleProps = { children: string; tintColor?: ColorValue; allowFontScaling?: boolean };

/**
 * A header title with the screen's (i) right after the words ("Benchmark ⓘ"):
 * the (i) opens that screen's "how it works" sheet. Only on screens that have
 * a guide (Training, Benchmark, Challenge, a run). Use as `headerTitle`.
 *
 * The returned function stays anonymous and only passes `topic` on as a prop:
 * the React Compiler compiles named components, and when the closure was a
 * named component it lifted the onPress out of it and lost `topic`
 * ("Property 'topic' doesn't exist" on tap).
 */
export function titleWithGuide(topic: GuideTopic) {
  // eslint-disable-next-line react/display-name -- kept anonymous on purpose, see above
  return (props: TitleProps) => <GuideTitle {...props} topic={topic} />;
}

function GuideTitle({ topic, children, allowFontScaling }: TitleProps & { topic: GuideTopic }) {
  return (
    <View style={styles.row}>
      {/* No tintColor: a pushed screen passes its Back-button blue, and titles stay black like the tabs. */}
      <HeaderTitle allowFontScaling={allowFontScaling}>
        {children}
      </HeaderTitle>
      <Pressable
        onPress={() => showGuide(topic)}
        hitSlop={12}
        style={styles.info}
        accessibilityRole="button"
        accessibilityLabel={GUIDES[topic].title}
      >
        <Icon source="information-outline" size={20} color={palette.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  info: { marginLeft: 6, padding: 2 },
});
