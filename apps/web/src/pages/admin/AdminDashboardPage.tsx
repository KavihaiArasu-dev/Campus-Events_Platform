import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '../../services/api';

interface OverviewResponse {
  stats: {
    totalUsers: number;
    totalOrganizers: number;
    totalAttendees: number;
    totalEvents: number;
    confirmedBookings: number;
    totalReviews: number;
  };
  eventBreakdown: {
    published: number;
    draft: number;
    completed: number;
    cancelled: number;
  };
  recentUsers: Array<{ _id: string; name: string; email: string; role: string; createdAt: string }>;
  recentEvents: Array<{ _id: string; title: string; category: string; status: string; capacity: number; confirmedCount: number }>;
  recentReviews: Array<{ _id: string; rating: number; comment: string; author?: { name: string }; event?: { title: string } }>;
}

export function AdminDashboardPage() {
  const query = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => (await api.get<OverviewResponse>('/admin/overview')).data,
  });

  if (query.isLoading) {
    return (
      <div>
        <h1 className="page-title">Admin Dashboard</h1>
        <p className="muted">Loading platform overview...</p>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div>
        <h1 className="page-title">Admin Dashboard</h1>
        <p role="alert" className="error">Failed to load admin overview.</p>
      </div>
    );
  }

  const { stats, eventBreakdown, recentUsers, recentEvents, recentReviews } = query.data;

  return (
    <div>
      <header className="page-header">
        <div>
          <div className="page-title-row">
            <h1 className="page-title">Admin Dashboard</h1>
            <span className="role-pill">Admin</span>
          </div>
          <p className="page-subtitle">Platform-wide overview of users, events, bookings, and reviews.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to="/admin/users" className="btn btn-primary">
            <Users size={15} /> Manage Users
          </Link>
          <Link to="/admin/analytics" className="btn btn-secondary">
            <BarChart3 size={15} /> View Analytics
          </Link>
        </div>
      </header>

      <section className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="stat-card">
          <div className="stat-top"><span>Total Users</span><span className="stat-icon indigo"><Users size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{stats.totalUsers}</span><span className="stat-note">Registered accounts</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Total Organizers</span><span className="stat-icon purple"><UserCheck size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{stats.totalOrganizers}</span><span className="stat-note">Event hosts</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Total Attendees</span><span className="stat-icon indigo"><ShieldCheck size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{stats.totalAttendees}</span><span className="stat-note">Students</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Total Events</span><span className="stat-icon orange"><Calendar size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{stats.totalEvents}</span><span className="stat-note">{eventBreakdown.published} published</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Confirmed Bookings</span><span className="stat-icon green"><CheckCircle2 size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{stats.confirmedBookings}</span><span className="stat-note green">Seats reserved</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Total Reviews</span><span className="stat-icon purple"><MessageSquare size={16} /></span></div>
          <div className="stat-bottom"><span className="stat-value">{stats.totalReviews}</span><span className="stat-note">Submitted feedback</span></div>
        </div>
      </section>

      <section className="section">
        <div className="section-header">
          <h2 className="section-title">Event Status Breakdown</h2>
          <Link to="/admin/events" className="btn btn-secondary">View All Events</Link>
        </div>
        <div className="stats-grid">
          <div className="stat-card"><div className="stat-top"><span>Published</span></div><span className="stat-value">{eventBreakdown.published}</span></div>
          <div className="stat-card"><div className="stat-top"><span>Draft</span></div><span className="stat-value">{eventBreakdown.draft}</span></div>
          <div className="stat-card"><div className="stat-top"><span>Completed</span></div><span className="stat-value">{eventBreakdown.completed}</span></div>
          <div className="stat-card"><div className="stat-top"><span>Cancelled</span></div><span className="stat-value">{eventBreakdown.cancelled}</span></div>
        </div>
      </section>

      <section className="reservation-grid">
        <div className="card">
          <div className="section-header">
            <h2 className="section-title">Recent Users</h2>
            <Link to="/admin/users" className="muted">See all</Link>
          </div>
          <div className="stack">
            {recentUsers.map((u) => (
              <div key={u._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{u.name}</div>
                  <div className="muted">{u.email}</div>
                </div>
                <span className="role-pill">{u.role}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="section-header">
            <h2 className="section-title">Recent Events</h2>
            <Link to="/admin/events" className="muted">See all</Link>
          </div>
          <div className="stack">
            {recentEvents.map((e) => (
              <div key={e._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{e.title}</div>
                  <div className="muted">{e.category} · {e.confirmedCount}/{e.capacity} seats</div>
                </div>
                <span className="badge badge-neutral">{e.status}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {recentReviews.length > 0 && (
        <section className="section" style={{ marginTop: '1.5rem' }}>
          <div className="card">
            <div className="section-header">
              <h2 className="section-title">Recent Reviews</h2>
              <Link to="/admin/reviews" className="muted">Moderate</Link>
            </div>
            <div className="stack">
              {recentReviews.map((r) => (
                <div key={r._id} style={{ borderBottom: '1px solid #f0f2f6', paddingBottom: '0.6rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{r.author?.name ?? 'Attendee'} — {r.event?.title ?? 'Event'}</strong>
                    <span className="badge">{r.rating} / 5</span>
                  </div>
                  <div className="muted">{r.comment}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
