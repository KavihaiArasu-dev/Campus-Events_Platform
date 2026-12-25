import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { RoleRoute } from './routes/RoleRoute';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { EventsListPage } from './pages/EventsListPage';
import { ExploreEventsPage } from './pages/ExploreEventsPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { MyReviewsPage } from './pages/MyReviewsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminEventsPage } from './pages/admin/AdminEventsPage';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminSeatsPage } from './pages/admin/AdminSeatsPage';
import { AdminReviewsPage } from './pages/admin/AdminReviewsPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { OrganizerDashboardPage } from './pages/organizer/OrganizerDashboardPage';
import { OrganizerEventsPage } from './pages/organizer/OrganizerEventsPage';
import { OrganizerCreateEventPage } from './pages/organizer/OrganizerCreateEventPage';
import { OrganizerAttendeesPage } from './pages/organizer/OrganizerAttendeesPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/events" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/403" element={<ForbiddenPage />} />

            {/* Attendee / Public */}
            <Route path="/events" element={<DashboardLayout><EventsListPage /></DashboardLayout>} />
            <Route path="/explore" element={<DashboardLayout><ExploreEventsPage /></DashboardLayout>} />
            <Route path="/events/:id" element={<DashboardLayout><EventDetailPage /></DashboardLayout>} />
            <Route
              path="/bookings/me"
              element={
                <ProtectedRoute>
                  <DashboardLayout><MyBookingsPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/reviews/me"
              element={
                <ProtectedRoute>
                  <DashboardLayout><MyReviewsPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <DashboardLayout><ProfilePage /></DashboardLayout>
                </ProtectedRoute>
              }
            />

            {/* Admin Portal */}
            <Route
              path="/admin/dashboard"
              element={<RoleRoute allowedRoles={['admin']}><DashboardLayout><AdminDashboardPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/admin/users"
              element={<RoleRoute allowedRoles={['admin']}><DashboardLayout><AdminUsersPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/admin/events"
              element={<RoleRoute allowedRoles={['admin']}><DashboardLayout><AdminEventsPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/admin/events/:id"
              element={<RoleRoute allowedRoles={['admin']}><DashboardLayout><EventDetailPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/admin/bookings"
              element={<RoleRoute allowedRoles={['admin']}><DashboardLayout><AdminBookingsPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/admin/seats"
              element={<RoleRoute allowedRoles={['admin']}><DashboardLayout><AdminSeatsPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/admin/reviews"
              element={<RoleRoute allowedRoles={['admin']}><DashboardLayout><AdminReviewsPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/admin/analytics"
              element={<RoleRoute allowedRoles={['admin']}><DashboardLayout><AdminAnalyticsPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/admin/profile"
              element={<RoleRoute allowedRoles={['admin']}><DashboardLayout><ProfilePage /></DashboardLayout></RoleRoute>}
            />

            {/* Organizer Portal */}
            <Route
              path="/organizer/dashboard"
              element={<RoleRoute allowedRoles={['organizer', 'admin']}><DashboardLayout><OrganizerDashboardPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/organizer/events"
              element={<RoleRoute allowedRoles={['organizer', 'admin']}><DashboardLayout><OrganizerEventsPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/organizer/events/:id"
              element={<RoleRoute allowedRoles={['organizer', 'admin']}><DashboardLayout><EventDetailPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/organizer/events/create"
              element={<RoleRoute allowedRoles={['organizer', 'admin']}><DashboardLayout><OrganizerCreateEventPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/organizer/attendees"
              element={<RoleRoute allowedRoles={['organizer', 'admin']}><DashboardLayout><OrganizerAttendeesPage /></DashboardLayout></RoleRoute>}
            />
            <Route
              path="/organizer/profile"
              element={<RoleRoute allowedRoles={['organizer', 'admin']}><DashboardLayout><ProfilePage /></DashboardLayout></RoleRoute>}
            />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
