import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '../services/api';
import type { BookingItem } from '../types/api';
import { CANCELLATION_POLICY_MESSAGE, canCancelBooking } from '../utils/cancellation';
import { useState } from 'react';

function isEventCompleted(booking: BookingItem): boolean {
  if (typeof booking.event === 'string') return false;
  if (booking.event.status === 'completed') return true;
  if (booking.event.endsAt && new Date(booking.event.endsAt).getTime() <= Date.now()) {
    return true;
  }
  return false;
}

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

  const bookings = query.data ?? [];
  const upcomingBookings = bookings.filter(
    (b) =>
      b.status !== 'cancelled' &&
      !isEventCompleted(b) &&
      (typeof b.event === 'string' || b.event.status !== 'cancelled')
  );
  const completedBookings = bookings.filter((b) => isEventCompleted(b));
  const cancelledBookings = bookings.filter(
    (b) =>
      !isEventCompleted(b) &&
      (b.status === 'cancelled' || (typeof b.event !== 'string' && b.event.status === 'cancelled'))
  );

  function renderBookingCard(b: BookingItem, isCompleted: boolean) {
    const ev = typeof b.event === 'string' ? null : b.event;
    return (
      <article key={b._id} className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
          <h3 className="event-title" style={{ margin: 0 }}>
            {ev ? <Link to={`/events/${ev._id}`}>{ev.title}</Link> : 'Event'}
          </h3>
          {isCompleted && <span className="badge badge-neutral">Completed</span>}
        </div>
        <p style={{ margin: '0.45rem 0' }}>
          Booking status:{' '}
          <span
            className={
              b.status === 'confirmed'
                ? 'badge'
                : b.status === 'waitlisted'
                  ? 'badge badge-warn'
                  : 'badge badge-danger'
            }
          >
            {b.status === 'waitlisted' ? `Waitlisted #${b.waitlistSequence}` : b.status}
          </span>
        </p>
        {ev && (
          <p className="muted" style={{ margin: '0.25rem 0 0.65rem' }}>
            {ev.venue} · {new Date(ev.startsAt).toLocaleString()}
          </p>
        )}
        {!isCompleted && b.status !== 'cancelled' && (
          canCancelBooking(ev?.startsAt, ev?.status) ? (
            <button
              type="button"
              className="btn btn-danger-outline"
              onClick={() => cancelMutation.mutate(b._id)}
              disabled={cancelMutation.isPending}
            >
              {cancelMutation.isPending ? 'Cancelling...' : b.status === 'waitlisted' ? 'Leave Waitlist' : 'Cancel Booking'}
            </button>
          ) : (
            <p className="muted" style={{ margin: '0.35rem 0 0' }}>{CANCELLATION_POLICY_MESSAGE}</p>
          )
        )}
      </article>
    );
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">My Bookings</h1>
          <p className="page-subtitle">View your upcoming reservations and completed event history.</p>
        </div>
      </header>

      {error && <p role="alert" className="error" style={{ marginBottom: '1rem' }}>{error}</p>}
      {query.isLoading && <p className="muted">Loading bookings...</p>}
      {query.isError && (
        <div className="card">
          <p role="alert" className="error" style={{ marginBottom: '0.75rem' }}>
            {getApiErrorMessage(query.error, 'Failed to load your bookings. Please try again.')}
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => void query.refetch()}>
            Retry
          </button>
        </div>
      )}

      {!query.isLoading && !query.isError && (
        <>
          <section className="section">
            <div className="section-header">
              <h2 className="section-title">Upcoming Events ({upcomingBookings.length})</h2>
            </div>
            {upcomingBookings.length > 0 ? (
              <div className="stack">{upcomingBookings.map((b) => renderBookingCard(b, false))}</div>
            ) : (
              <div className="card">
                <p className="muted" style={{ margin: 0 }}>You have no upcoming bookings.</p>
              </div>
            )}
          </section>

          <section className="section">
            <div className="section-header">
              <h2 className="section-title">Completed Events ({completedBookings.length})</h2>
            </div>
            {completedBookings.length > 0 ? (
              <div className="stack">{completedBookings.map((b) => renderBookingCard(b, true))}</div>
            ) : (
              <div className="card">
                <p className="muted" style={{ margin: 0 }}>No completed events yet.</p>
              </div>
            )}
          </section>

          {cancelledBookings.length > 0 && (
            <section className="section">
              <div className="section-header">
                <h2 className="section-title">Cancelled ({cancelledBookings.length})</h2>
              </div>
              <div className="stack">{cancelledBookings.map((b) => renderBookingCard(b, false))}</div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
