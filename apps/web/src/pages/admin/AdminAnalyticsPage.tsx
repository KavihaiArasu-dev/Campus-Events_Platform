import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';

interface AnalyticsRow {
  category: string;
  month: string;
  eventCount: number;
  confirmedBookings: number;
  fillRatePercent: number;
  averageRating: number;
}

export function AdminAnalyticsPage() {
  const query = useQuery({
    queryKey: ['admin', 'analytics'],
    queryFn: async () => (await api.get<{ analytics: AnalyticsRow[] }>('/analytics/events')).data.analytics,
  });

  const rows = query.data ?? [];
  const totalEvents = rows.reduce((s, r) => s + r.eventCount, 0);
  const totalConfirmed = rows.reduce((s, r) => s + r.confirmedBookings, 0);
  const avgFill = rows.length > 0 ? rows.reduce((s, r) => s + r.fillRatePercent, 0) / rows.length : 0;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Real-time MongoDB aggregation by category and month.</p>
        </div>
      </header>

      <section className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="stat-card">
          <div className="stat-top"><span>Events (Aggregated)</span></div>
          <span className="stat-value">{totalEvents}</span>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Confirmed Bookings</span></div>
          <span className="stat-value">{totalConfirmed}</span>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Avg Fill Rate</span></div>
          <span className="stat-value">{avgFill.toFixed(1)}%</span>
        </div>
      </section>

      <div className="card" style={{ overflowX: 'auto' }}>
        <h2 className="section-title" style={{ marginBottom: '1rem' }}>Category × Month Performance</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '0.65rem' }}>Month</th>
              <th style={{ padding: '0.65rem' }}>Category</th>
              <th style={{ padding: '0.65rem' }}>Events</th>
              <th style={{ padding: '0.65rem' }}>Confirmed Bookings</th>
              <th style={{ padding: '0.65rem', minWidth: 180 }}>Fill Rate</th>
              <th style={{ padding: '0.65rem' }}>Avg Rating</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.month}-${r.category}`} style={{ borderBottom: '1px solid #f0f2f6' }}>
                <td style={{ padding: '0.65rem', fontWeight: 600 }}>{r.month}</td>
                <td style={{ padding: '0.65rem', textTransform: 'capitalize' }}>{r.category}</td>
                <td style={{ padding: '0.65rem' }}>{r.eventCount}</td>
                <td style={{ padding: '0.65rem' }}>{r.confirmedBookings}</td>
                <td style={{ padding: '0.65rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ flex: 1, height: 8, background: '#eef0f5', borderRadius: 999, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.min(100, r.fillRatePercent)}%`,
                          height: '100%',
                          background: r.fillRatePercent >= 80 ? 'var(--orange)' : 'var(--primary)',
                        }}
                      />
                    </div>
                    <span style={{ fontSize: '0.8rem', minWidth: 42 }}>{r.fillRatePercent}%</span>
                  </div>
                </td>
                <td style={{ padding: '0.65rem' }}>
                  {r.averageRating > 0 ? `${r.averageRating.toFixed(2)} / 5` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {query.isLoading && <p className="muted" style={{ padding: '1rem' }}>Loading analytics...</p>}
        {!query.isLoading && rows.length === 0 && (
          <p className="muted" style={{ padding: '1rem' }}>No analytics data available yet.</p>
        )}
      </div>
    </div>
  );
}
