import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getApiErrorMessage } from '../../services/api';

const CATEGORIES = ['tech', 'workshop', 'music', 'career', 'arts', 'sports'];

export function OrganizerCreateEventPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('tech');
  const [venue, setVenue] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [capacity, setCapacity] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submitEvent(publishAfter: boolean) {
    setError(null);
    if (!title.trim() || !description.trim() || !venue.trim() || !startsAt || !endsAt) {
      setError('Please complete all required fields.');
      return;
    }
    if (new Date(endsAt) <= new Date(startsAt)) {
      setError('End date/time must be after start date/time.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.post<{ event: { _id: string } }>('/events', {
        title: title.trim(),
        description: description.trim(),
        category,
        venue: venue.trim(),
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        capacity: Number(capacity),
      });
      if (publishAfter) {
        await api.post(`/events/${created.data.event._id}/publish`);
      }
      navigate('/organizer/events');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create event.'));
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitEvent(false);
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Create Event</h1>
          <p className="page-subtitle">Publish a new campus event or save it as a draft.</p>
        </div>
      </header>

      <form onSubmit={handleFormSubmit} className="card stack" style={{ maxWidth: 680 }}>
        <label>
          Event Title
          <input type="text" required minLength={3} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Description
          <textarea rows={4} required maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="reservation-grid">
          <label>
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Venue
            <input type="text" required value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. Main Auditorium" />
          </label>
        </div>
        <div className="reservation-grid">
          <label>
            Start Date &amp; Time
            <input type="datetime-local" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </label>
          <label>
            End Date &amp; Time
            <input type="datetime-local" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </label>
        </div>
        <label>
          Maximum Capacity
          <input type="number" required min={1} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} />
        </label>

        {error && <p role="alert" className="error">{error}</p>}

        <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="submit" className="btn btn-secondary" disabled={submitting}>
            Save as Draft
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={submitting}
            onClick={() => void submitEvent(true)}
          >
            {submitting ? 'Saving...' : 'Publish Event'}
          </button>
        </div>
      </form>
    </div>
  );
}
