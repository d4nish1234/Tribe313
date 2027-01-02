import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { palette } from '../theme';

export function DangerZone({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[styles.box, style]}>
      <Text variant="titleMedium" style={{ color: palette.danger }} accessibilityRole="header">
        Danger zone
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderColor: palette.danger,
    borderRadius: 12,
    backgroundColor: 'rgba(215, 38, 61, 0.04)',
    padding: 16,
    gap: 12,
  },
});
