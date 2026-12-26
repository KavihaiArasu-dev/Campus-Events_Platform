import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { CalendarPlus, Eye, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import type { EventItem } from '../../types/api';

export function AdminEventsPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const query = useQuery({
    queryKey: ['admin', 'events', { search, category }],
    queryFn: async () => {
      const params: Record<string, string | number> = { limit: 50 };
      if (search.trim()) params.q = search.trim();
      if (category) params.category = category;
      return (await api.get<{ items: EventItem[] }>('/events', { params })).data.items;
    },
  });

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Event Overview</h1>
          <p className="page-subtitle">Platform-wide monitoring of events, capacity, and ratings.</p>
        </div>
        <Link to="/organizer/events/create" className="btn btn-primary">
          <CalendarPlus size={15} /> Create Event
        </Link>
      </header>

      <div className="section-header">
        <div className="search-input">
          <Search size={15} className="search-icon" />
          <input
            type="search"
            aria-label="Search events"
            placeholder="Search by event title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          <option value="tech">Tech</option>
          <option value="workshop">Workshop</option>
          <option value="music">Music</option>
          <option value="career">Career</option>
          <option value="arts">Arts</option>
          <option value="sports">Sports</option>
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
              <th style={{ padding: '0.65rem' }}>Confirmed</th>
              <th style={{ padding: '0.65rem' }}>Rating</th>
              <th style={{ padding: '0.65rem' }}>Status</th>
              <th style={{ padding: '0.65rem' }}>Details</th>
            </tr>
          </thead>
          <tbody>
            {(query.data ?? []).map((ev) => (
              <tr key={ev._id} style={{ borderBottom: '1px solid #f0f2f6' }}>
                <td style={{ padding: '0.65rem', fontWeight: 600 }}>{ev.title}</td>
                <td style={{ padding: '0.65rem', textTransform: 'capitalize' }}>{ev.category}</td>
                <td style={{ padding: '0.65rem' }}>{ev.venue}</td>
                <td style={{ padding: '0.65rem' }} className="muted">{new Date(ev.startsAt).toLocaleDateString()}</td>
                <td style={{ padding: '0.65rem' }}>{ev.confirmedCount} / {ev.capacity}</td>
                <td style={{ padding: '0.65rem' }}>
                  {ev.reviewCount > 0 ? `${ev.averageRating.toFixed(1)} (${ev.reviewCount})` : '—'}
                </td>
                <td style={{ padding: '0.65rem' }}><span className="badge badge-neutral">{ev.status}</span></td>
                <td style={{ padding: '0.65rem' }}>
                  <Link to={`/events/${ev._id}`} className="btn btn-secondary" style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}>
                    <Eye size={14} /> View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {query.isLoading && <p className="muted" style={{ padding: '1rem' }}>Loading events...</p>}
        {!query.isLoading && (query.data?.length ?? 0) === 0 && (
          <p className="muted" style={{ padding: '1rem' }}>No events found.</p>
        )}
      </div>
    </div>
  );
}
