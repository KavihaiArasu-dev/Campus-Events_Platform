import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../services/api';
import type { EventItem } from '../types/api';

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

export function ExploreEventsPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const query = useInfiniteQuery({
    queryKey: ['explore-events', { search, category }],
    initialPageParam: '' as string,
    queryFn: async ({ pageParam }) => {
      const params: Record<string, string | number> = { limit: 6 };
      if (search.trim()) params.q = search.trim();
      if (category) params.category = category;
      if (pageParam) params.cursor = pageParam;
      return (await api.get<EventsResponse>('/events', { params })).data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const events = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Explore Events</h1>
          <p className="page-subtitle">Browse all upcoming campus events, workshops, and showcases.</p>
        </div>
        <div className="search-input">
          <Search size={15} className="search-icon" />
          <input
            type="search"
            aria-label="Search events"
            placeholder="Search events..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </header>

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

      {query.isLoading && <p className="muted">Loading events...</p>}
      {query.isError && <p role="alert" className="error">Failed to load events.</p>}

      <div className="event-grid">
        {events.map((ev) => {
          const seatsLeft = Math.max(0, ev.capacity - ev.confirmedCount);
          const isFull = seatsLeft === 0;
          return (
            <article key={ev._id} className="event-card">
              <div className={`event-banner cat-${ev.category.toLowerCase()}`}>
                <span className="banner-chip">{ev.category}</span>
              </div>
              <div className="event-body">
                <h2 className="event-title">
                  <Link to={`/events/${ev._id}`}>{ev.title}</Link>
                </h2>
                <div className="event-meta">
                  {new Date(ev.startsAt).toLocaleString()} · {ev.venue}
                </div>
                <p className="event-desc">{ev.description}</p>
                <div className="event-footer">
                  <span className="muted">
                    {isFull ? 'Full · Waitlist open' : `${seatsLeft} / ${ev.capacity} seats left`}
                  </span>
                  <Link to={`/events/${ev._id}`} className={isFull ? 'btn btn-waitlist' : 'btn btn-primary'}>
                    {isFull ? 'View Waitlist' : 'View Event'}
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {!query.isLoading && events.length === 0 && (
        <p className="muted" style={{ marginTop: '1rem' }}>No events found.</p>
      )}

      {query.hasNextPage && (
        <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          >
            {query.isFetchingNextPage ? 'Loading...' : 'Load More Events'}
          </button>
        </div>
      )}
    </div>
  );
}
