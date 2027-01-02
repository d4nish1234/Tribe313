import { router } from 'expo-router';
import { CardRow } from '@/src/components/Cards';
import { dateAndTime } from '@/src/lib/dates';
import type { EventDoc } from '@/src/types';

/** An event in a card list: title, then date and place. Opens the event. */
export function EventRow({ event, first }: { event: EventDoc; first?: boolean }) {
  const when = dateAndTime(event.startsAt.toDate());
  const where = event.location?.label;
  return (
    <CardRow
      first={first}
      title={event.title}
      subtitle={where ? `${when} · ${where}` : when}
      onPress={() => router.push({ pathname: '/event/[id]', params: { id: event.id } })}
    />
  );
}
