import type { Reminder, ReminderState } from '../lib/bookings';

const LABEL: Partial<Record<ReminderState, string>> = {
  overdue: 'Date passed',
  soon: 'Within 2 weeks',
  now: 'Book now',
  'this-month': 'This month',
  'month-passed': 'Month passed',
};

/** Shows the reminder exactly as written in the Sheet, plus a plain-text state tag. */
export function ReminderText({ reminder, state }: { reminder: Reminder; state: ReminderState }) {
  const tag = LABEL[state];
  return (
    <span className={`reminder reminder-${state}`}>
      <span className="reminder-text">{reminder.text}</span>
      {tag && <span className="reminder-tag">{state === 'overdue' ? '⚠ ' : ''}{tag}</span>}
    </span>
  );
}
