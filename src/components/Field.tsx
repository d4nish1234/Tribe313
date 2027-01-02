import { useEffect, useState, type ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { TextInput, useTheme } from 'react-native-paper';
import { palette } from '@/src/theme';

/** How long Paper's label takes to move out of the way when a field is tapped. */
const LABEL_MOVE_MS = 180;

/**
 * Every text field in the app: Paper's outlined one, white. Use this, never
 * Paper's TextInput directly (`TextInput.Icon` is fine for `right`).
 *
 * `required` adds the * to the label. A screen's main button stays disabled
 * until its required fields are filled in. Optional ones say "(optional)".
 *
 * Paper shows the placeholder while the label is still moving over it, so
 * it's held back until the label is out of the way.
 */
export function Field({
  label,
  required,
  placeholder,
  onFocus,
  onBlur,
  style,
  ...rest
}: Omit<ComponentProps<typeof TextInput>, 'mode' | 'label'> & { label?: string; required?: boolean }) {
  const { animation } = useTheme();
  const [focused, setFocused] = useState(false);
  const [labelMoved, setLabelMoved] = useState(false);

  useEffect(() => {
    if (!focused) return;
    const t = setTimeout(() => setLabelMoved(true), LABEL_MOVE_MS * animation.scale);
    return () => clearTimeout(t);
  }, [focused, animation.scale]);

  return (
    <TextInput
      accessibilityLabel={label && required ? `${label}, required` : label}
      {...rest}
      mode="outlined"
      label={label && required ? `${label} *` : label}
      placeholder={!label || (focused && labelMoved) ? placeholder : undefined}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        setLabelMoved(false);
        onBlur?.(e);
      }}
      style={[styles.field, style]}
    />
  );
}

const styles = StyleSheet.create({
  // Also the patch behind the label where it crosses the outline.
  field: { backgroundColor: palette.surface },
});
