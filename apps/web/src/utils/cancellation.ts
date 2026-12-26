const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function canCancelBooking(startsAt?: string, eventStatus?: string): boolean {
  if (!startsAt) return false;
  if (eventStatus === 'cancelled' || eventStatus === 'completed') return false;
  const deadline = new Date(startsAt).getTime() - TWENTY_FOUR_HOURS_MS;
  return Date.now() <= deadline;
}

export const CANCELLATION_POLICY_MESSAGE =
  'Cancellation is available only up to 24 hours before the event starts.';
