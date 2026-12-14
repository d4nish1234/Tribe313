import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { AppButton } from './AppButton';
import { CardRow } from './Cards';
import { BottomSheet } from '@/src/benchmark/components/BottomSheet';
import { B } from '@/src/benchmark/theme';
import { Text } from 'react-native-paper';

/**
 * The picker needs a Date, but this is only a calendar date. Build it at noon
 * so no timezone or daylight-saving change can move it to another day.
 */
function toDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}
const toValue = (date: Date) => format(date, 'yyyy-MM-dd');

/**
 * A date row ('Tue, 5 Jan 2027 ›') that opens the phone's own calendar: on
 * iOS in a bottom sheet with Cancel / Done (nothing changes until Done), on
 * Android the system's calendar dialog. Dates outside `min`–`max` are greyed
 * out. Values are 'YYYY-MM-DD'.
 */
export function DateField({
  label,
  value,
  onChange,
  min,
  max,
  first,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  first?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const limits = { minimumDate: min ? toDate(min) : undefined, maximumDate: max ? toDate(max) : undefined };

  const show = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: toDate(value),
        mode: 'date',
        ...limits,
        onChange: (e, d) => {
          if (e.type === 'set' && d) onChange(toValue(d));
        },
      });
      return;
    }
    setDraft(value);
    setOpen(true);
  };

  return (
    <>
      <CardRow
        first={first}
        title={label}
        right={<Text style={styles.value}>{format(toDate(value), 'EEE, d MMM yyyy')}</Text>}
        onPress={disabled ? undefined : show}
        chevron={disabled ? null : 'forward'}
        accessibilityRole={disabled ? 'text' : 'button'}
      />
      {Platform.OS === 'ios' ? (
        <BottomSheet
          visible={open}
          onClose={() => setOpen(false)}
          title={label}
          scroll={false}
          footer={
            <View style={styles.buttons}>
              <AppButton variant="secondary" style={styles.btn} onPress={() => setOpen(false)}>
                Cancel
              </AppButton>
              <AppButton
                style={styles.btn}
                onPress={() => {
                  setOpen(false);
                  onChange(draft);
                }}
              >
                Done
              </AppButton>
            </View>
          }
        >
          <DateTimePicker
            value={toDate(draft)}
            mode="date"
            display="inline"
            accentColor={B.green}
            themeVariant="light"
            {...limits}
            onChange={(_, d) => d && setDraft(toValue(d))}
          />
        </BottomSheet>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  value: { fontSize: 15, fontWeight: '600', color: B.text },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1 },
});
