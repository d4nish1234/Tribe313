import { SegmentedToggle } from './SegmentedToggle';
import type { RsvpStatus } from '../types';

export function RsvpPicker({
  value,
  onChange,
}: {
  value: RsvpStatus | undefined;
  onChange: (v: RsvpStatus) => void;
}) {
  return (
    <SegmentedToggle<RsvpStatus>
      value={value}
      onChange={onChange}
      options={[
        { value: 'yes', label: 'Yes' },
        { value: 'maybe', label: 'Maybe' },
        { value: 'no', label: 'No' },
      ]}
    />
  );
}
