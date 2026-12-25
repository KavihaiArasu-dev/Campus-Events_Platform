import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, XCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';

interface AdminBookingRow {
  _id: string;
  status: 'confirmed' | 'waitlisted' | 'cancelled';
  waitlistSequence: number | null;
  createdAt: string;
  attendee?: { name: string; email: string };
  event?: { _id: string; title: string; venue: string; startsAt: string };
}

export function AdminBookingsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'bookings', statusFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = { limit: 100 };
      if (statusFilter) params.status = statusFilter;
      return (await api.get<{ items: AdminBookingRow[] }>('/admin/bookings', { params })).data.items;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (bookingId: string) => api.delete(`/bookings/${bookingId}`),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Booking cancelled and seat/waitlist updated transactionally.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'seats'] });
    },
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to cancel booking.') }),
  });

  const rows = (query.data ?? []).filter((b) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      b._id.toLowerCase().includes(q) ||
      (b.attendee?.name.toLowerCase().includes(q) ?? false) ||
      (b.attendee?.email.toLowerCase().includes(q) ?? false) ||
      (b.event?.title.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Booking Management</h1>
          <p className="page-subtitle">View and manage all confirmed, waitlisted, and cancelled bookings.</p>
        </div>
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
            aria-label="Search bookings"
            placeholder="Search by ID, attendee, or event..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="waitlisted">Waitlisted</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '0.65rem' }}>Attendee</th>
              <th style={{ padding: '0.65rem' }}>Event</th>
              <th style={{ padding: '0.65rem' }}>Status</th>
              <th style={{ padding: '0.65rem' }}>Waitlist #</th>
              <th style={{ padding: '0.65rem' }}>Booked</th>
              <th style={{ padding: '0.65rem' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b._id} style={{ borderBottom: '1px solid #f0f2f6' }}>
                <td style={{ padding: '0.65rem' }}>
                  <div style={{ fontWeight: 600 }}>{b.attendee?.name ?? 'Unknown'}</div>
                  <div className="muted">{b.attendee?.email}</div>
                </td>
                <td style={{ padding: '0.65rem' }}>
                  {b.event ? <Link to={`/admin/events/${b.event._id}`}>{b.event.title}</Link> : 'Event'}
                </td>
                <td style={{ padding: '0.65rem' }}>
                  <span
                    className={
                      b.status === 'confirmed'
                        ? 'badge'
                        : b.status === 'waitlisted'
                          ? 'badge badge-warn'
                          : 'badge badge-danger'
                    }
                  >
                    {b.status}
                  </span>
                </td>
                <td style={{ padding: '0.65rem' }}>{b.waitlistSequence ? `#${b.waitlistSequence}` : '—'}</td>
                <td style={{ padding: '0.65rem' }} className="muted">{new Date(b.createdAt).toLocaleDateString()}</td>
                <td style={{ padding: '0.65rem' }}>
                  {b.status !== 'cancelled' && (
                    <button
                      type="button"
                      className="btn btn-danger-outline"
                      disabled={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate(b._id)}
                    >
                      <XCircle size={14} /> Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {query.isLoading && <p className="muted" style={{ padding: '1rem' }}>Loading bookings...</p>}
        {!query.isLoading && rows.length === 0 && (
          <p className="muted" style={{ padding: '1rem' }}>No bookings found.</p>
        )}
      </div>
    </div>
  );
}
