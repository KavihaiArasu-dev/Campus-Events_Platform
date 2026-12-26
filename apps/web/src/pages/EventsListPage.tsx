import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Search,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { BookingItem, EventItem } from '../types/api';
import { CANCELLATION_POLICY_MESSAGE, canCancelBooking } from '../utils/cancellation';

interface EventsResponse {
  items: EventItem[];
  nextCursor: string | null;
}

const CATEGORIES = [
  { key: '', label: 'All Events' },
  { key: 'tech', label: 'Tech & AI' },
  { key: 'workshop', label: 'Workshops' },
  { key: 'music', label: 'Arts & Music' },
  { key: 'career', label: 'Career' },
  { key: 'sports', label: 'Sports' },
];

export function EventsListPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const eventsQuery = useInfiniteQuery({
    queryKey: ['events', { search, category }],
    initialPageParam: '' as string,
    queryFn: async ({ pageParam }) => {
      const params: Record<string, string | number> = { limit: 6 };
      if (search.trim()) params.q = search.trim();
      if (category) params.category = category;
      if (pageParam) params.cursor = pageParam;
      const res = await api.get<EventsResponse>('/events', { params });
      return res.data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const bookingsQuery = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: async () => (await api.get<{ bookings: BookingItem[] }>('/bookings/me')).data.bookings,
    enabled: Boolean(user),
  });

  const bookMutation = useMutation({
    mutationFn: async (eventId: string) =>
      (await api.post<{ booking: BookingItem; waitlisted: boolean; message: string }>('/bookings', { eventId })).data,
    onSuccess: (data) => {
      setFeedback({ type: 'success', text: data.message });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Could not book event.') });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (bookingId: string) => api.delete(`/bookings/${bookingId}`),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Booking cancelled.' });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Could not cancel booking.') });
    },
  });

  const events = eventsQuery.data?.pages.flatMap((p) => p.items) ?? [];
  const bookings = bookingsQuery.data ?? [];
  const activeBookings = bookings.filter((b) => b.status !== 'cancelled');
  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const waitlistedCount = bookings.filter((b) => b.status === 'waitlisted').length;
  const attendedCount = bookings.filter(
    (b) => b.status === 'confirmed' && typeof b.event !== 'string' && b.event.status === 'completed'
  ).length;
  const closestWaitlist = bookings
    .filter((b) => b.status === 'waitlisted' && b.waitlistSequence !== null)
    .sort((a, b) => (a.waitlistSequence ?? 999) - (b.waitlistSequence ?? 999))[0];

  const firstName = user?.name?.split(' ')[0] ?? 'Student';

  return (
    <div>
      <header className="page-header">
        <div>
          <div className="page-title-row">
            <h1 className="page-title">
              {user ? `Welcome back, ${firstName}` : 'Discover Campus Events'}
            </h1>
            {user && <span className="role-pill">{user.role}</span>}
          </div>
          <p className="page-subtitle">
            {user
              ? 'Track your confirmed seats, monitor waitlist positions, and book upcoming campus events.'
              : 'Browse upcoming workshops, hackathons, and student showcases. Sign in to reserve your seat.'}
          </p>
        </div>
        {user ? (
          <Link to="/bookings/me" className="btn btn-secondary">
            <Ticket size={15} />
            View My Bookings
          </Link>
        ) : (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Link to="/login" className="btn btn-secondary">Sign in</Link>
            <Link to="/register" className="btn btn-primary">Register</Link>
          </div>
        )}
      </header>

      {feedback && (
        <p role="alert" className={feedback.type === 'success' ? 'success' : 'error'} style={{ marginBottom: '1rem' }}>
          {feedback.text}
        </p>
      )}

      {/* 4 KPI Stat Cards (authenticated users only) */}
      {user && (
      <section className="stats-grid" aria-label="Booking summary">
        <div className="stat-card">
          <div className="stat-top">
            <span>Total Bookings</span>
            <span className="stat-icon indigo"><CalendarCheck size={16} /></span>
          </div>
          <div className="stat-bottom">
            <span className="stat-value">{activeBookings.length}</span>
            <span className="stat-note">Active reservations</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Confirmed Bookings</span>
            <span className="stat-icon green"><CheckCircle2 size={16} /></span>
          </div>
          <div className="stat-bottom">
            <span className="stat-value">{confirmedCount}</span>
            <span className="stat-note green">Seats guaranteed</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Waitlisted Bookings</span>
            <span className="stat-icon orange"><Clock size={16} /></span>
          </div>
          <div className="stat-bottom">
            <span className="stat-value">{waitlistedCount}</span>
            <span className="stat-note orange">
              {closestWaitlist ? `Closest: #${closestWaitlist.waitlistSequence} in queue` : 'None queued'}
            </span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Attended Events</span>
            <span className="stat-icon purple"><Sparkles size={16} /></span>
          </div>
          <div className="stat-bottom">
            <span className="stat-value">{attendedCount}</span>
            <span className="stat-note">Completed events</span>
          </div>
        </div>
      </section>
      )}

      {/* Upcoming Reservations & Waitlist */}
      {user && activeBookings.length > 0 && (
        <section className="section">
          <div className="section-header">
            <h2 className="section-title">Upcoming Reservations &amp; Waitlist</h2>
            <span className="muted">Live seat status</span>
          </div>
          <div className="reservation-grid">
            {activeBookings.slice(0, 4).map((b) => {
              const ev = typeof b.event === 'string' ? null : b.event;
              return (
                <article key={b._id} className="reservation-card">
                  <div>
                    {b.status === 'confirmed' ? (
                      <span className="badge">
                        <CheckCircle2 size={13} /> Confirmed
                      </span>
                    ) : (
                      <span className="badge badge-warn">
                        <Clock size={13} /> Waitlist #{b.waitlistSequence}
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="event-title">
                      {ev ? <Link to={`/events/${ev._id}`}>{ev.title}</Link> : 'Campus Event'}
                    </h3>
                    {ev && (
                      <div className="event-meta">
                        {new Date(ev.startsAt).toLocaleString()} · {ev.venue}
                      </div>
                    )}
                  </div>
                  <div className="reservation-footer">
                    <span className="muted">
                      {b.status === 'waitlisted' ? 'Auto-confirms if a seat opens' : 'Seat reserved'}
                    </span>
                    {canCancelBooking(ev?.startsAt, ev?.status) ? (
                      <button
                        type="button"
                        className="btn btn-danger-outline"
                        onClick={() => cancelMutation.mutate(b._id)}
                        disabled={cancelMutation.isPending}
                      >
                        {b.status === 'waitlisted' ? 'Leave Waitlist' : 'Cancel Booking'}
                      </button>
                    ) : (
                      <span className="muted" title={CANCELLATION_POLICY_MESSAGE}>Closed (&lt;24h)</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Discover Campus Events */}
      <section className="section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Discover Campus Events</h2>
            <p className="section-subtitle">Search upcoming lectures, hands-on workshops, and student showcases.</p>
          </div>
          <div className="search-input">
            <Search size={15} className="search-icon" />
            <input
              type="search"
              aria-label="Search events"
              placeholder="Search events, clubs, or halls..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="pill-bar" role="tablist" aria-label="Category filters">
          {CATEGORIES.map((c) => (
            <button
              key={c.key || 'all'}
              type="button"
              role="tab"
              aria-selected={category === c.key}
              className={`pill${category === c.key ? ' active' : ''}`}
              onClick={() => setCategory(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>

        {eventsQuery.isLoading && <p className="muted">Loading events...</p>}
        {eventsQuery.isError && <p role="alert" className="error">Failed to load events.</p>}

        <div className="event-grid">
          {events.map((ev) => {
            const seatsLeft = Math.max(0, ev.capacity - ev.confirmedCount);
            const isFull = seatsLeft === 0;
            const myBooking = activeBookings.find(
              (b) => (typeof b.event === 'string' ? b.event : b.event._id) === ev._id
            );

            return (
              <article key={ev._id} className="event-card">
                <div className={`event-banner cat-${ev.category.toLowerCase()}`}>
                  <span className="banner-chip">{ev.category}</span>
                </div>
                <div className="event-body">
                  <h3 className="event-title">
                    <Link to={`/events/${ev._id}`}>{ev.title}</Link>
                  </h3>
                  <div className="event-meta">
                    {new Date(ev.startsAt).toLocaleString()} · {ev.venue}
                  </div>
                  <p className="event-desc">{ev.description}</p>
                  <div className="event-footer">
                    <span className="muted">
                      {isFull ? 'Full · Waitlist open' : `${seatsLeft} / ${ev.capacity} seats left`}
                    </span>
                    {myBooking ? (
                      <span className={myBooking.status === 'confirmed' ? 'badge' : 'badge badge-warn'}>
                        {myBooking.status === 'confirmed'
                          ? 'Confirmed'
                          : `Waitlist #${myBooking.waitlistSequence}`}
                      </span>
                    ) : user ? (
                      <button
                        type="button"
                        className={isFull ? 'btn btn-waitlist' : 'btn btn-primary'}
                        onClick={() => bookMutation.mutate(ev._id)}
                        disabled={bookMutation.isPending}
                      >
                        {isFull ? 'Join Waitlist' : 'Book Now'}
                      </button>
                    ) : (
                      <Link to="/login" className={isFull ? 'btn btn-waitlist' : 'btn btn-primary'}>
                        {isFull ? 'Join Waitlist' : 'Book Now'}
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {!eventsQuery.isLoading && events.length === 0 && (
          <p className="muted" style={{ marginTop: '1rem' }}>No events found matching your filters.</p>
        )}

        <div className="section-header" style={{ marginTop: '1.25rem' }}>
          <span className="muted">Showing {events.length} upcoming event{events.length === 1 ? '' : 's'}</span>
          {eventsQuery.hasNextPage && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => eventsQuery.fetchNextPage()}
              disabled={eventsQuery.isFetchingNextPage}
            >
              {eventsQuery.isFetchingNextPage ? 'Loading...' : 'Load More Events'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
