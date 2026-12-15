import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { palette } from '../theme';

// The splash screen's logo, cropped from assets/images/splash-icon.png. Its
// background is the theme green, so it blends into the band.
const LOGO = require('../../assets/images/brand-logo.png');
const ASPECT = 731 / 499;

/**
 * The 313 Tribe logo (the same one as the splash screen) on a forest-green
 * band. `large` is for the sign-in screens; the default heads onboarding.
 */
export function BrandLogo({ size = 'regular', style }: { size?: 'regular' | 'large'; style?: StyleProp<ViewStyle> }) {
  const width = size === 'large' ? 180 : 140;
  return (
    <View style={[styles.band, style]} accessible accessibilityRole="header" accessibilityLabel="313 Tribe">
      <Image source={LOGO} style={{ width, height: width / ASPECT }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: palette.primary, alignItems: 'center', paddingVertical: 20 },
});
