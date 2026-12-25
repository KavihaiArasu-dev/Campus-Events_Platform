import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../../services/api';
import type { EventItem } from '../../types/api';

interface AttendeeRow {
  _id: string;
  status: 'confirmed' | 'waitlisted' | 'cancelled';
  waitlistSequence: number | null;
  createdAt: string;
  attendee?: { name: string; email: string };
}

export function OrganizerAttendeesPage() {
  const [searchParams] = useSearchParams();
  const [selectedEventId, setSelectedEventId] = useState(searchParams.get('eventId') ?? '');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const eventsQuery = useQuery({
    queryKey: ['organizer', 'events'],
    queryFn: async () => (await api.get<{ items: EventItem[] }>('/events/mine')).data.items,
  });

  const events = eventsQuery.data ?? [];
  const activeEventId = selectedEventId || events[0]?._id || '';
  const selectedEvent = events.find((e) => e._id === activeEventId);

  const attendeesQuery = useQuery({
    queryKey: ['organizer', 'attendees', activeEventId],
    queryFn: async () =>
      (await api.get<{ attendees: AttendeeRow[] }>(`/events/${activeEventId}/attendees`)).data.attendees,
    enabled: Boolean(activeEventId),
  });

  const rows = (attendeesQuery.data ?? []).filter((r) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (r.attendee?.name.toLowerCase().includes(q) ?? false) ||
      (r.attendee?.email.toLowerCase().includes(q) ?? false);
    const matchesStatus = !statusFilter || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const confirmedCount = (attendeesQuery.data ?? []).filter((r) => r.status === 'confirmed').length;
  const waitlistedCount = (attendeesQuery.data ?? []).filter((r) => r.status === 'waitlisted').length;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Attendees</h1>
          <p className="page-subtitle">View confirmed seats and FIFO waitlist positions for your events.</p>
        </div>
        <select
          aria-label="Select event"
          value={activeEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
        >
          {events.map((ev) => (
            <option key={ev._id} value={ev._id}>{ev.title}</option>
          ))}
        </select>
      </header>

      {selectedEvent && (
        <section className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          <div className="stat-card"><div className="stat-top"><span>Capacity</span></div><span className="stat-value">{selectedEvent.capacity}</span></div>
          <div className="stat-card"><div className="stat-top"><span>Confirmed</span></div><span className="stat-value" style={{ color: 'var(--green)' }}>{confirmedCount}</span></div>
          <div className="stat-card"><div className="stat-top"><span>Waitlisted</span></div><span className="stat-value" style={{ color: 'var(--orange)' }}>{waitlistedCount}</span></div>
          <div className="stat-card"><div className="stat-top"><span>Available</span></div><span className="stat-value">{Math.max(0, selectedEvent.capacity - confirmedCount)}</span></div>
        </section>
      )}

      <div className="section-header">
        <div className="search-input">
          <Search size={15} className="search-icon" />
          <input
            type="search"
            aria-label="Search attendees"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select aria-label="Filter by booking status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="waitlisted">Waitlisted</option>
        </select>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '0.65rem' }}>Attendee</th>
              <th style={{ padding: '0.65rem' }}>Email</th>
              <th style={{ padding: '0.65rem' }}>Status</th>
              <th style={{ padding: '0.65rem' }}>Waitlist #</th>
              <th style={{ padding: '0.65rem' }}>Booked At</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id} style={{ borderBottom: '1px solid #f0f2f6' }}>
                <td style={{ padding: '0.65rem', fontWeight: 600 }}>{r.attendee?.name ?? 'Unknown'}</td>
                <td style={{ padding: '0.65rem' }}>{r.attendee?.email ?? '—'}</td>
                <td style={{ padding: '0.65rem' }}>
                  <span className={r.status === 'confirmed' ? 'badge' : 'badge badge-warn'}>
                    {r.status}
                  </span>
                </td>
                <td style={{ padding: '0.65rem' }}>{r.waitlistSequence ? `#${r.waitlistSequence}` : '—'}</td>
                <td style={{ padding: '0.65rem' }} className="muted">{new Date(r.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {attendeesQuery.isLoading && <p className="muted" style={{ padding: '1rem' }}>Loading attendees...</p>}
        {!attendeesQuery.isLoading && rows.length === 0 && (
          <p className="muted" style={{ padding: '1rem' }}>No attendees found for this event.</p>
        )}
      </div>
    </div>
  );
}
