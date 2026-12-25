import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';

interface AdminReviewRow {
  _id: string;
  rating: number;
  comment: string;
  createdAt: string;
  author?: { name: string; email: string };
  event?: { title: string; category: string };
}

export function AdminReviewsPage() {
  const queryClient = useQueryClient();
  const [ratingFilter, setRatingFilter] = useState('');
  const [toDelete, setToDelete] = useState<AdminReviewRow | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'reviews', ratingFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = { limit: 50 };
      if (ratingFilter) params.rating = Number(ratingFilter);
      return (await api.get<{ items: AdminReviewRow[] }>('/admin/reviews', { params })).data.items;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (reviewId: string) => api.delete(`/reviews/${reviewId}`),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Review deleted and event rating updated.' });
      setToDelete(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to delete review.') });
      setToDelete(null);
    },
  });

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Review Management</h1>
          <p className="page-subtitle">Monitor and moderate reviews submitted by attendees.</p>
        </div>
        <select aria-label="Filter by rating" value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)}>
          <option value="">All ratings</option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>{n} star{n === 1 ? '' : 's'}</option>
          ))}
        </select>
      </header>

      {feedback && (
        <p role="alert" className={feedback.type === 'success' ? 'success' : 'error'} style={{ marginBottom: '1rem' }}>
          {feedback.text}
        </p>
      )}

      <div className="card" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '0.65rem' }}>Attendee</th>
              <th style={{ padding: '0.65rem' }}>Event</th>
              <th style={{ padding: '0.65rem' }}>Rating</th>
              <th style={{ padding: '0.65rem' }}>Comment</th>
              <th style={{ padding: '0.65rem' }}>Submitted</th>
              <th style={{ padding: '0.65rem' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {(query.data ?? []).map((r) => (
              <tr key={r._id} style={{ borderBottom: '1px solid #f0f2f6' }}>
                <td style={{ padding: '0.65rem', fontWeight: 600 }}>{r.author?.name ?? 'Unknown'}</td>
                <td style={{ padding: '0.65rem' }}>{r.event?.title ?? 'Event'}</td>
                <td style={{ padding: '0.65rem' }}><span className="badge">{r.rating} / 5</span></td>
                <td style={{ padding: '0.65rem', maxWidth: 320 }}>{r.comment || '—'}</td>
                <td style={{ padding: '0.65rem' }} className="muted">{new Date(r.createdAt).toLocaleDateString()}</td>
                <td style={{ padding: '0.65rem' }}>
                  <button
                    type="button"
                    className="btn btn-danger-outline"
                    onClick={() => setToDelete(r)}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {query.isLoading && <p className="muted" style={{ padding: '1rem' }}>Loading reviews...</p>}
        {!query.isLoading && (query.data?.length ?? 0) === 0 && (
          <p className="muted" style={{ padding: '1rem' }}>No reviews found.</p>
        )}
      </div>

      {toDelete && (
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
            <h2 style={{ marginTop: 0 }}>Delete Review?</h2>
            <p className="muted">
              This will permanently remove the review by <strong>{toDelete.author?.name}</strong> and
              recompute the event&apos;s rating aggregate on the server.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setToDelete(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: 'var(--red)' }}
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(toDelete._id)}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
