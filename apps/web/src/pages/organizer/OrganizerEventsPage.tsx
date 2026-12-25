import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Eye, Search, Send, XCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import type { EventItem } from '../../types/api';

export function OrganizerEventsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [toCancel, setToCancel] = useState<EventItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const query = useQuery({
    queryKey: ['organizer', 'events'],
    queryFn: async () => (await api.get<{ items: EventItem[] }>('/events/mine')).data.items,
  });

  const publishMutation = useMutation({
    mutationFn: async (eventId: string) => api.post(`/events/${eventId}/publish`),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Event published and now visible to students.' });
      queryClient.invalidateQueries({ queryKey: ['organizer', 'events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to publish event.') }),
  });

  const cancelMutation = useMutation({
    mutationFn: async (eventId: string) => api.post(`/events/${eventId}/cancel`),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Event cancelled and active bookings updated.' });
      setToCancel(null);
      queryClient.invalidateQueries({ queryKey: ['organizer', 'events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to cancel event.') });
      setToCancel(null);
    },
  });

  const filtered = (query.data ?? []).filter((ev) => {
    const matchesSearch = !search.trim() || ev.title.toLowerCase().includes(search.trim().toLowerCase());
    const matchesStatus = !statusFilter || ev.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">My Events</h1>
          <p className="page-subtitle">Manage drafts, published events, and cancellations.</p>
        </div>
        <Link to="/organizer/events/create" className="btn btn-primary">
          <CalendarPlus size={15} /> Create Event
        </Link>
      </header>

      {feedback && (
        <p role="alert" className={feedback.type === 'success' ? 'success' : 'error'} style={{ marginBottom: '1rem' }}>
          {feedback.text}
        </p>
      )}

      <div className="section-header">
        <div className="search-input">
          <Search size={15} className="search-icon" />
          <input
            type="search"
            aria-label="Search my events"
            placeholder="Search by event title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '0.65rem' }}>Title</th>
              <th style={{ padding: '0.65rem' }}>Category</th>
              <th style={{ padding: '0.65rem' }}>Venue</th>
              <th style={{ padding: '0.65rem' }}>Starts</th>
              <th style={{ padding: '0.65rem' }}>Confirmed / Cap</th>
              <th style={{ padding: '0.65rem' }}>Status</th>
              <th style={{ padding: '0.65rem' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((ev) => (
              <tr key={ev._id} style={{ borderBottom: '1px solid #f0f2f6' }}>
                <td style={{ padding: '0.65rem', fontWeight: 600 }}>{ev.title}</td>
                <td style={{ padding: '0.65rem', textTransform: 'capitalize' }}>{ev.category}</td>
                <td style={{ padding: '0.65rem' }}>{ev.venue}</td>
                <td style={{ padding: '0.65rem' }} className="muted">{new Date(ev.startsAt).toLocaleDateString()}</td>
                <td style={{ padding: '0.65rem' }}>{ev.confirmedCount} / {ev.capacity}</td>
                <td style={{ padding: '0.65rem' }}>
                  <span
                    className={
                      ev.status === 'published'
                        ? 'badge'
                        : ev.status === 'draft'
                          ? 'badge badge-warn'
                          : ev.status === 'cancelled'
                            ? 'badge badge-danger'
                            : 'badge badge-neutral'
                    }
                  >
                    {ev.status}
                  </span>
                </td>
                <td style={{ padding: '0.65rem', display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <Link to={`/events/${ev._id}`} className="btn btn-secondary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.78rem' }}>
                    <Eye size={13} /> View
                  </Link>
                  {ev.status === 'draft' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: '0.3rem 0.6rem', fontSize: '0.78rem' }}
                      disabled={publishMutation.isPending}
                      onClick={() => publishMutation.mutate(ev._id)}
                    >
                      <Send size={13} /> Publish
                    </button>
                  )}
                  {(ev.status === 'draft' || ev.status === 'published') && (
                    <button
                      type="button"
                      className="btn btn-danger-outline"
                      style={{ padding: '0.3rem 0.6rem', fontSize: '0.78rem' }}
                      onClick={() => setToCancel(ev)}
                    >
                      <XCircle size={13} /> Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {query.isLoading && <p className="muted" style={{ padding: '1rem' }}>Loading events...</p>}
        {!query.isLoading && filtered.length === 0 && (
          <p className="muted" style={{ padding: '1rem' }}>No events found.</p>
        )}
      </div>

      {toCancel && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(20, 23, 43, 0.45)',
            display: 'grid',
            placeItems: 'center',
            padding: '1rem',
            zIndex: 50,
          }}
        >
          <div className="auth-card">
            <h2 style={{ marginTop: 0 }}>Cancel Event?</h2>
            <p className="muted">
              Cancelling <strong>{toCancel.title}</strong> will cancel all confirmed and waitlisted
              bookings in a single atomic transaction.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setToCancel(null)}>
                Keep Event
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: 'var(--red)' }}
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(toCancel._id)}
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
