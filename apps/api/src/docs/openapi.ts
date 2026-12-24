export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Campus Event Booking & Review Platform API',
    version: '1.0.0',
    description:
      'REST API with JWT auth, rotating refresh cookies, atomic transactional booking, FIFO waitlist, optimistic concurrency, exact review aggregation, and admin analytics.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/auth/register': { post: { summary: 'Register a new attendee', tags: ['Auth'] } },
    '/auth/login': { post: { summary: 'Login and receive access token + refresh cookie', tags: ['Auth'] } },
    '/auth/refresh': { post: { summary: 'Rotate refresh cookie and issue new access token', tags: ['Auth'] } },
    '/auth/logout': { post: { summary: 'Revoke refresh token and clear cookie', tags: ['Auth'] } },
    '/auth/me': { get: { summary: 'Get authenticated user profile', tags: ['Auth'], security: [{ bearerAuth: [] }] } },
    '/events': {
      get: { summary: 'List published events (cursor paginated, filter/search/sort)', tags: ['Events'] },
      post: { summary: 'Create a draft event (organizer/admin)', tags: ['Events'], security: [{ bearerAuth: [] }] },
    },
    '/events/{id}': {
      get: { summary: 'Get event details', tags: ['Events'] },
      patch: { summary: 'Update event with optimistic concurrency (If-Match / version)', tags: ['Events'], security: [{ bearerAuth: [] }] },
      delete: { summary: 'Delete event (owner/admin)', tags: ['Events'], security: [{ bearerAuth: [] }] },
    },
    '/events/{id}/publish': { post: { summary: 'Publish a draft event', tags: ['Events'], security: [{ bearerAuth: [] }] } },
    '/events/{id}/cancel': { post: { summary: 'Cancel event and all active bookings transactionally', tags: ['Events'], security: [{ bearerAuth: [] }] } },
    '/events/{id}/attendees': { get: { summary: 'List confirmed and waitlisted attendees', tags: ['Events'], security: [{ bearerAuth: [] }] } },
    '/bookings': { post: { summary: 'Book event or join FIFO waitlist (supports Idempotency-Key)', tags: ['Bookings'], security: [{ bearerAuth: [] }] } },
    '/bookings/me': { get: { summary: 'List current user bookings', tags: ['Bookings'], security: [{ bearerAuth: [] }] } },
    '/bookings/{id}': { delete: { summary: 'Cancel booking (24h cutoff; promotes waitlist head)', tags: ['Bookings'], security: [{ bearerAuth: [] }] } },
    '/events/{id}/reviews': {
      get: { summary: 'List reviews for an event (cursor paginated)', tags: ['Reviews'] },
      post: { summary: 'Create review (confirmed attendee on completed event)', tags: ['Reviews'], security: [{ bearerAuth: [] }] },
    },
    '/reviews/{id}': {
      patch: { summary: 'Edit own review', tags: ['Reviews'], security: [{ bearerAuth: [] }] },
      delete: { summary: 'Delete review (author or admin)', tags: ['Reviews'], security: [{ bearerAuth: [] }] },
    },
    '/admin/users/{id}/role': { patch: { summary: 'Update user role (admin only)', tags: ['Admin'], security: [{ bearerAuth: [] }] } },
    '/analytics/events': { get: { summary: 'Event analytics per category per month (admin only)', tags: ['Analytics'], security: [{ bearerAuth: [] }] } },
  },
};
