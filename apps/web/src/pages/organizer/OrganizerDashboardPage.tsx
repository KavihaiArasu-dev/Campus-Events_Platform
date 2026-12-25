import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Ticket,
  Users,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { EventItem } from '../../types/api';

export function OrganizerDashboardPage() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ['organizer', 'events'],
    queryFn: async () => (await api.get<{ items: EventItem[] }>('/events/mine')).data.items,
  });

  const events = query.data ?? [];
  const published = events.filter((e) => e.status === 'published');
  const drafts = events.filter((e) => e.status === 'draft');
  const completed = events.filter((e) => e.status === 'completed');
  const totalConfirmed = events.reduce((s, e) => s + e.confirmedCount, 0);
  const totalCapacity = events.reduce((s, e) => s + e.capacity, 0);
  const availableSeats = Math.max(0, totalCapacity - totalConfirmed);
  const fillRate = totalCapacity > 0 ? Math.round((totalConfirmed / totalCapacity) * 100) : 0;

  return (
    <div>
      <header className="page-header">
        <div>
          <div className="page-title-row">
            <h1 className="page-title">Welcome, {user?.name?.split(' ')[0] ?? 'Organizer'}</h1>
            <span className="role-pill">Organizer</span>
          </div>
          <p className="page-subtitle">Manage your campus events, monitor seat fill rates, and view attendees.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to="/organizer/events/create" className="btn btn-primary">
            <CalendarPlus size={15} /> Create Event
          </Link>
          <Link to="/organizer/attendees" className="btn btn-secondary">
            <Users size={15} /> View Attendees
          </Link>
        </div>
      </header>

      <section className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="stat-card">
          <div className="stat-top"><span>Total Events</span><span className="stat-icon indigo"><Calendar size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{events.length}</span><span className="stat-note">Owned by you</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Published</span><span className="stat-icon green"><CheckCircle2 size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{published.length}</span><span className="stat-note green">Live for booking</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Draft Events</span><span className="stat-icon orange"><Clock size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{drafts.length}</span><span className="stat-note orange">Not yet published</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Completed</span><span className="stat-icon purple"><CheckCircle2 size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{completed.length}</span><span className="stat-note">Past events</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Confirmed Bookings</span><span className="stat-icon green"><Ticket size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{totalConfirmed}</span><span className="stat-note">{fillRate}% fill rate</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Available Seats</span><span className="stat-icon indigo"><Users size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{availableSeats}</span><span className="stat-note">Across all events</span></div>
        </div>
      </section>

      <section className="section">
        <div className="section-header">
          <h2 className="section-title">Your Events</h2>
          <Link to="/organizer/events" className="btn btn-secondary">Manage All</Link>
        </div>

        {query.isLoading && <p className="muted">Loading your events...</p>}
        {query.isError && <p role="alert" className="error">Failed to load events.</p>}

        <div className="event-grid">
          {events.slice(0, 4).map((ev) => {
            const seatsLeft = Math.max(0, ev.capacity - ev.confirmedCount);
            return (
              <article key={ev._id} className="event-card">
                <div className={`event-banner cat-${ev.category.toLowerCase()}`}>
                  <span className="banner-chip">{ev.category}</span>
                  <span className="banner-chip">{ev.status}</span>
                </div>
                <div className="event-body">
                  <h3 className="event-title">
                    <Link to={`/events/${ev._id}`}>{ev.title}</Link>
                  </h3>
                  <div className="event-meta">
                    {new Date(ev.startsAt).toLocaleString()} · {ev.venue}
                  </div>
                  <div className="event-footer">
                    <span className="muted">
                      {ev.confirmedCount}/{ev.capacity} confirmed · {seatsLeft} left
                    </span>
                    <Link to={`/organizer/attendees?eventId=${ev._id}`} className="btn btn-secondary" style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}>
                      Attendees
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {!query.isLoading && events.length === 0 && (
          <div className="card">
            <p className="muted">You haven&apos;t created any events yet.</p>
            <Link to="/organizer/events/create" className="btn btn-primary">Create Your First Event</Link>
          </div>
        )}
      </section>
    </div>
  );
}
