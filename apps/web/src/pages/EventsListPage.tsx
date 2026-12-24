import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import type { EventItem } from '../types/api';

interface EventsResponse {
  items: EventItem[];
  nextCursor: string | null;
}

const CATEGORIES = ['', 'tech', 'workshop', 'music', 'career', 'arts', 'sports'];

export function EventsListPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const query = useInfiniteQuery({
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

  const events = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <main className="page">
      <h1>Campus Events</h1>
      <div className="filters">
        <label>
          Search
          <input
            type="search"
            placeholder="Search events..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c || 'all'} value={c}>
                {c ? c : 'All categories'}
              </option>
            ))}
          </select>
        </label>
      </div>

      {query.isLoading && <p>Loading events...</p>}
      {query.isError && <p role="alert" className="error">Failed to load events.</p>}

      <div className="card-grid">
        {events.map((ev) => {
          const isFull = ev.confirmedCount >= ev.capacity;
          return (
            <article key={ev._id} className="card">
              <h2>
                <Link to={`/events/${ev._id}`}>{ev.title}</Link>
              </h2>
              <p className="muted">
                {ev.category} · {ev.venue}
              </p>
              <p>{new Date(ev.startsAt).toLocaleString()}</p>
              <p>
                Seats: {ev.confirmedCount}/{ev.capacity}{' '}
                {isFull ? <span className="badge badge-warn">Full (Waitlist)</span> : <span className="badge">Open</span>}
              </p>
              {ev.reviewCount > 0 && (
                <p>
                  Rating: {ev.averageRating.toFixed(1)} / 5 ({ev.reviewCount})
                </p>
              )}
            </article>
          );
        })}
      </div>

      {!query.isLoading && events.length === 0 && <p>No events found.</p>}

      {query.hasNextPage && (
        <div style={{ marginTop: '1rem' }}>
          <button
            type="button"
            onClick={() => query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          >
            {query.isFetchingNextPage ? 'Loading...' : 'Load more'}
          </button>
        </div>
      )}
    </main>
  );
}
