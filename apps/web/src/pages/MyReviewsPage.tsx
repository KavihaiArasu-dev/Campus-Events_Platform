import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';

interface MyReviewItem {
  _id: string;
  rating: number;
  comment: string;
  createdAt: string;
  event?: { _id: string; title: string; category: string; venue: string };
}

export function MyReviewsPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const query = useQuery({
    queryKey: ['reviews', 'me'],
    queryFn: async () => (await api.get<{ reviews: MyReviewItem[] }>('/reviews/me')).data.reviews,
  });

  const deleteMutation = useMutation({
    mutationFn: async (reviewId: string) => api.delete(`/reviews/${reviewId}`),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Review deleted.' });
      queryClient.invalidateQueries({ queryKey: ['reviews', 'me'] });
    },
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to delete review.') }),
  });

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">My Reviews</h1>
          <p className="page-subtitle">Manage reviews you have submitted for completed campus events.</p>
        </div>
      </header>

      {feedback && (
        <p role="alert" className={feedback.type === 'success' ? 'success' : 'error'} style={{ marginBottom: '1rem' }}>
          {feedback.text}
        </p>
      )}

      {query.isLoading && <p className="muted">Loading your reviews...</p>}
      {query.isError && <p role="alert" className="error">Failed to load reviews.</p>}

      <div className="stack">
        {(query.data ?? []).map((r) => (
          <article key={r._id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <h2 className="event-title">
                  {r.event ? <Link to={`/events/${r.event._id}`}>{r.event.title}</Link> : 'Campus Event'}
                </h2>
                <div className="event-meta">{new Date(r.createdAt).toLocaleDateString()}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="badge">{r.rating} / 5</span>
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(r._id)}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
            <p style={{ marginTop: '0.6rem', marginBottom: 0 }}>{r.comment || 'No comment provided.'}</p>
          </article>
        ))}
        {!query.isLoading && (query.data?.length ?? 0) === 0 && (
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>
              You haven&apos;t submitted any reviews yet. Attend a completed event to share your feedback!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
