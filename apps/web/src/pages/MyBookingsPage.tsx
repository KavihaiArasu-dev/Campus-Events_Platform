import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '../services/api';
import type { BookingItem } from '../types/api';
import { CANCELLATION_POLICY_MESSAGE, canCancelBooking } from '../utils/cancellation';
import { useState } from 'react';

export function MyBookingsPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: async () => (await api.get<{ bookings: BookingItem[] }>('/bookings/me')).data.bookings,
  });

  const cancelMutation = useMutation({
    mutationFn: async (bookingId: string) => api.delete(`/bookings/${bookingId}`),
    onSuccess: () => {
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] });
    },
    onError: (err) => setError(getApiErrorMessage(err, 'Could not cancel booking.')),
  });

  return (
    <main className="page">
      <h1>My Bookings</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {query.isLoading && <p>Loading bookings...</p>}
      <div className="stack">
        {(query.data ?? []).map((b) => {
          const ev = typeof b.event === 'string' ? null : b.event;
          return (
            <article key={b._id} className="card">
              <h2>
                {ev ? <Link to={`/events/${ev._id}`}>{ev.title}</Link> : 'Event'}
              </h2>
              <p>
                Status:{' '}
                <strong>
                  {b.status === 'waitlisted' ? `Waitlisted #${b.waitlistSequence}` : b.status}
                </strong>
              </p>
              {ev && <p className="muted">{ev.venue} · {new Date(ev.startsAt).toLocaleString()}</p>}
              {b.status !== 'cancelled' && (
                canCancelBooking(ev?.startsAt, ev?.status) ? (
                  <button
                    type="button"
                    className="btn btn-danger-outline"
                    onClick={() => cancelMutation.mutate(b._id)}
                    disabled={cancelMutation.isPending}
                  >
                    {cancelMutation.isPending ? 'Cancelling...' : 'Cancel'}
                  </button>
                ) : (
                  <p className="muted" style={{ margin: '0.35rem 0 0' }}>{CANCELLATION_POLICY_MESSAGE}</p>
                )
              )}
            </article>
          );
        })}
        {!query.isLoading && (query.data?.length ?? 0) === 0 && <p>You have no bookings yet.</p>}
      </div>
    </main>
  );
}
