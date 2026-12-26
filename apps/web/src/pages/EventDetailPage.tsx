import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, getApiErrorMessage } from '../services/api';
import type { BookingItem, EventItem, ReviewItem } from '../types/api';
import { CANCELLATION_POLICY_MESSAGE, canCancelBooking } from '../utils/cancellation';

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [bookingMsg, setBookingMsg] = useState<string | null>(null);
  const [bookingErr, setBookingErr] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewErr, setReviewErr] = useState<string | null>(null);

  const eventQuery = useQuery({
    queryKey: ['event', id],
    queryFn: async () => (await api.get<{ event: EventItem }>(`/events/${id}`)).data.event,
    enabled: Boolean(id),
  });

  const reviewsQuery = useQuery({
    queryKey: ['reviews', id],
    queryFn: async () => (await api.get<{ items: ReviewItem[] }>(`/events/${id}/reviews`)).data.items,
    enabled: Boolean(id),
  });

  const myBookingsQuery = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: async () => (await api.get<{ bookings: BookingItem[] }>('/bookings/me')).data.bookings,
    enabled: Boolean(user),
  });

  const activeBooking = myBookingsQuery.data?.find((b) => {
    const eventId = typeof b.event === 'string' ? b.event : b.event._id;
    return eventId === id && b.status !== 'cancelled';
  });

  const bookMutation = useMutation({
    mutationFn: async () =>
      (await api.post<{ booking: BookingItem; waitlisted: boolean; message: string }>('/bookings', { eventId: id })).data,
    onSuccess: (data) => {
      setBookingErr(null);
      setBookingMsg(data.message);
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] });
    },
    onError: (err) => {
      setBookingMsg(null);
      setBookingErr(getApiErrorMessage(err, 'Could not book event.'));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (bookingId: string) => (await api.delete(`/bookings/${bookingId}`)).data,
    onSuccess: () => {
      setBookingErr(null);
      setBookingMsg('Booking cancelled.');
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] });
    },
    onError: (err) => {
      setBookingMsg(null);
      setBookingErr(getApiErrorMessage(err, 'Could not cancel booking.'));
    },
  });

  // Optimistic review submit with rollback on error.
  const reviewMutation = useMutation({
    mutationFn: async (payload: { rating: number; comment: string }) =>
      (await api.post<{ review: ReviewItem }>(`/events/${id}/reviews`, payload)).data.review,
    onMutate: async (payload) => {
      setReviewErr(null);
      await queryClient.cancelQueries({ queryKey: ['reviews', id] });
      const previous = queryClient.getQueryData<ReviewItem[]>(['reviews', id]) ?? [];
      const optimistic: ReviewItem = {
        _id: `temp-${Date.now()}`,
        event: id!,
        author: { _id: user?.id ?? 'me', name: user?.name ?? 'You' },
        rating: payload.rating,
        comment: payload.comment,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<ReviewItem[]>(['reviews', id], [optimistic, ...previous]);
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['reviews', id], context.previous);
      }
      setReviewErr(getApiErrorMessage(err, 'Could not submit review.'));
    },
    onSuccess: () => {
      setComment('');
      queryClient.invalidateQueries({ queryKey: ['reviews', id] });
      queryClient.invalidateQueries({ queryKey: ['event', id] });
    },
  });

  function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    reviewMutation.mutate({ rating, comment });
  }

  if (eventQuery.isLoading) return <main className="page"><p>Loading event...</p></main>;
  if (eventQuery.isError || !eventQuery.data) {
    return <main className="page"><p role="alert" className="error">Event not found.</p></main>;
  }

  const ev = eventQuery.data;
  const isFull = ev.confirmedCount >= ev.capacity;

  return (
    <main className="page">
      <p><Link to="/events">&larr; Back to events</Link></p>
      <h1>{ev.title}</h1>
      <p className="muted">
        {ev.category} · {ev.venue} · {new Date(ev.startsAt).toLocaleString()}
      </p>
      <p>{ev.description}</p>
      <p>
        Status: <strong>{ev.status}</strong> · Seats: {ev.confirmedCount}/{ev.capacity}
      </p>

      <section className="card" style={{ marginTop: '1rem' }}>
        <h2>Booking</h2>
        {!user && (
          <p><Link to="/login">Sign in</Link> to book this event.</p>
        )}
        {user && activeBooking && (
          <div>
            <p>
              Your status:{' '}
              <strong>
                {activeBooking.status === 'waitlisted'
                  ? `Waitlisted #${activeBooking.waitlistSequence}`
                  : 'Confirmed'}
              </strong>
            </p>
            {canCancelBooking(ev.startsAt, ev.status) ? (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => cancelMutation.mutate(activeBooking._id)}
                disabled={cancelMutation.isPending}
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Cancel booking'}
              </button>
            ) : (
              <p className="muted" style={{ margin: '0.35rem 0 0' }}>{CANCELLATION_POLICY_MESSAGE}</p>
            )}
          </div>
        )}
        {user && !activeBooking && ev.status === 'published' && (
          <button
            type="button"
            onClick={() => bookMutation.mutate()}
            disabled={bookMutation.isPending}
          >
            {bookMutation.isPending ? 'Booking...' : isFull ? 'Join waitlist' : 'Book seat'}
          </button>
        )}
        {bookingMsg && <p className="success">{bookingMsg}</p>}
        {bookingErr && <p role="alert" className="error">{bookingErr}</p>}
      </section>

      <section style={{ marginTop: '1.5rem' }}>
        <h2>Reviews ({ev.reviewCount})</h2>
        {ev.reviewCount > 0 && <p>Average rating: {ev.averageRating.toFixed(1)} / 5</p>}

        {user && ev.status === 'completed' && (
          <form onSubmit={handleReviewSubmit} className="stack card" style={{ marginBottom: '1rem' }}>
            <label>
              Rating
              <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} star{n === 1 ? '' : 's'}</option>
                ))}
              </select>
            </label>
            <label>
              Comment
              <textarea
                rows={3}
                maxLength={2000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </label>
            {reviewErr && <p role="alert" className="error">{reviewErr}</p>}
            <button type="submit" disabled={reviewMutation.isPending}>
              {reviewMutation.isPending ? 'Submitting...' : 'Submit review'}
            </button>
          </form>
        )}

        {(reviewsQuery.data ?? []).map((r) => (
          <article key={r._id} className="card" style={{ marginBottom: '0.75rem' }}>
            <strong>{typeof r.author === 'string' ? 'Attendee' : r.author.name}</strong> — {r.rating}/5
            <p>{r.comment}</p>
          </article>
        ))}
        {!reviewsQuery.isLoading && (reviewsQuery.data?.length ?? 0) === 0 && <p>No reviews yet.</p>}
      </section>
    </main>
  );
}
