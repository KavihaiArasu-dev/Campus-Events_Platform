import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '../../services/api';

interface AdminSeatEventRow {
  _id: string;
  title: string;
  category: string;
  status: string;
  capacity: number;
  confirmedCount: number;
  waitlistSeq: number;
  version: number;
  organizer?: { name: string; email: string };
}

export function AdminSeatsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminSeatEventRow | null>(null);
  const [newCapacity, setNewCapacity] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'seats'],
    queryFn: async () => (await api.get<{ items: AdminSeatEventRow[] }>('/admin/events')).data.items,
  });

  const capacityMutation = useMutation({
    mutationFn: async ({ event, capacity }: { event: AdminSeatEventRow; capacity: number }) =>
      api.patch(
        `/events/${event._id}`,
        { capacity },
        { headers: { 'If-Match': `"${event.version}"` } }
      ),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Event capacity updated.' });
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'seats'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to update capacity.') });
      setEditing(null);
    },
  });

  const events = query.data ?? [];
  const totalCap = events.reduce((s, e) => s + e.capacity, 0);
  const totalConfirmed = events.reduce((s, e) => s + e.confirmedCount, 0);
  const totalAvailable = Math.max(0, totalCap - totalConfirmed);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Seat Management</h1>
          <p className="page-subtitle">Monitor and adjust event capacities safely across the platform.</p>
        </div>
      </header>

      {feedback && (
        <p role="alert" className={feedback.type === 'success' ? 'success' : 'error'} style={{ marginBottom: '1rem' }}>
          {feedback.text}
        </p>
      )}

      <section className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="stat-card"><div className="stat-top"><span>Total Capacity</span></div><span className="stat-value">{totalCap}</span></div>
        <div className="stat-card"><div className="stat-top"><span>Confirmed Seats</span></div><span className="stat-value" style={{ color: 'var(--green)' }}>{totalConfirmed}</span></div>
        <div className="stat-card"><div className="stat-top"><span>Available Seats</span></div><span className="stat-value">{totalAvailable}</span></div>
      </section>

      <div className="card" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '0.65rem' }}>Event</th>
              <th style={{ padding: '0.65rem' }}>Organizer</th>
              <th style={{ padding: '0.65rem' }}>Capacity</th>
              <th style={{ padding: '0.65rem' }}>Confirmed</th>
              <th style={{ padding: '0.65rem' }}>Available</th>
              <th style={{ padding: '0.65rem' }}>Fill Rate</th>
              <th style={{ padding: '0.65rem' }}>Status</th>
              <th style={{ padding: '0.65rem' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev) => {
              const available = Math.max(0, ev.capacity - ev.confirmedCount);
              const fill = ev.capacity > 0 ? Math.round((ev.confirmedCount / ev.capacity) * 100) : 0;
              return (
                <tr key={ev._id} style={{ borderBottom: '1px solid #f0f2f6' }}>
                  <td style={{ padding: '0.65rem', fontWeight: 600 }}>
                    <Link to={`/admin/events/${ev._id}`}>{ev.title}</Link>
                  </td>
                  <td style={{ padding: '0.65rem' }} className="muted">{ev.organizer?.name ?? '—'}</td>
                  <td style={{ padding: '0.65rem' }}>{ev.capacity}</td>
                  <td style={{ padding: '0.65rem' }}>{ev.confirmedCount}</td>
                  <td style={{ padding: '0.65rem' }}>{available}</td>
                  <td style={{ padding: '0.65rem' }}>{fill}%</td>
                  <td style={{ padding: '0.65rem' }}><span className="badge badge-neutral">{ev.status}</span></td>
                  <td style={{ padding: '0.65rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                      onClick={() => {
                        setEditing(ev);
                        setNewCapacity(ev.capacity);
                      }}
                    >
                      Adjust Capacity
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {query.isLoading && <p className="muted" style={{ padding: '1rem' }}>Loading seat allocations...</p>}
      </div>

      {editing && (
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
            <h2 style={{ marginTop: 0 }}>Adjust Capacity</h2>
            <p className="muted">
              Event: <strong>{editing.title}</strong><br />
              Confirmed bookings: <strong>{editing.confirmedCount}</strong> (minimum allowed capacity)
            </p>
            <div className="stack">
              <label>
                New Maximum Capacity
                <input
                  type="number"
                  min={Math.max(1, editing.confirmedCount)}
                  value={newCapacity}
                  onChange={(e) => setNewCapacity(Number(e.target.value))}
                />
              </label>
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={capacityMutation.isPending}
                  onClick={() => capacityMutation.mutate({ event: editing, capacity: newCapacity })}
                >
                  {capacityMutation.isPending ? 'Saving...' : 'Save Capacity'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
