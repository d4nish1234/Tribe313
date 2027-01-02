import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { AppButton } from './AppButton';
import { CardRow } from './Cards';
import { BottomSheet } from '@/src/benchmark/components/BottomSheet';
import { B } from '@/src/benchmark/theme';
import { fullDate } from '@/src/lib/dates';
import { formatTimeOfDay } from '@/src/lib/recurrence';
import { Text } from 'react-native-paper';

/** Times are picked in steps of this many minutes. */
const MINUTE_STEP = 5;

/**
 * The picker needs a Date, but this is only a calendar date. Build it at noon
 * so no timezone or daylight-saving change can move it to another day.
 */
function dateOf(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}
/** Likewise only a time: put it on a day with no daylight-saving change. */
function timeOf(time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return new Date(2027, 0, 1, h, m, 0, 0);
}

/**
 * A date row ('Tue, 5 Jan 2027 ›') that opens the phone's own calendar: on
 * iOS in a bottom sheet with Cancel / Done (nothing changes until Done), on
 * Android the system's calendar dialog. Dates outside `min`–`max` are greyed
 * out. Values are 'YYYY-MM-DD'.
 */
export function DateField({
  min,
  max,
  ...rest
}: FieldProps & {
  min?: string;
  max?: string;
}) {
  return (
    <PickerRow
      {...rest}
      mode="date"
      shown={fullDate(rest.value)}
      toPicker={dateOf}
      fromPicker={(d) => format(d, 'yyyy-MM-dd')}
      limits={{ minimumDate: min ? dateOf(min) : undefined, maximumDate: max ? dateOf(max) : undefined }}
    />
  );
}

/** A time row ('8:00 AM ›'), the same way: a wheel on iOS, the system's clock on Android. Values are 'HH:mm'. */
export function TimeField(props: FieldProps) {
  return (
    <PickerRow
      {...props}
      mode="time"
      shown={formatTimeOfDay(props.value)}
      toPicker={timeOf}
      fromPicker={(d) => format(d, 'HH:mm')}
      limits={{ minuteInterval: MINUTE_STEP }}
    />
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  first?: boolean;
  disabled?: boolean;
}

function PickerRow({
  label,
  value,
  onChange,
  first,
  disabled,
  mode,
  shown,
  toPicker,
  fromPicker,
  limits,
}: FieldProps & {
  mode: 'date' | 'time';
  shown: string;
  toPicker: (value: string) => Date;
  fromPicker: (date: Date) => string;
  limits: { minimumDate?: Date; maximumDate?: Date; minuteInterval?: 5 };
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  const show = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: toPicker(value),
        mode,
        ...limits,
        onChange: (e, d) => {
          if (e.type === 'set' && d) onChange(fromPicker(d));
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
        right={<Text style={styles.value}>{shown}</Text>}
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
            value={toPicker(draft)}
            mode={mode}
            display={mode === 'date' ? 'inline' : 'spinner'}
            accentColor={B.green}
            themeVariant="light"
            {...limits}
            style={styles.picker}
            onChange={(_, d) => d && setDraft(fromPicker(d))}
          />
        </BottomSheet>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  value: { fontSize: 15, fontWeight: '600', color: B.text },
  picker: { alignSelf: 'center' },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1 },
});
