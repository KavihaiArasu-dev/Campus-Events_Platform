import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Calendar,
  CalendarPlus,
  Compass,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Ticket,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavEntry {
  to: string;
  label: string;
  icon: ReactNode;
}

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();

  const attendeeNav: NavEntry[] = [
    { to: '/events', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
    { to: '/explore', label: 'Explore Events', icon: <Compass size={17} /> },
    { to: '/bookings/me', label: 'My Bookings', icon: <Ticket size={17} /> },
    { to: '/reviews/me', label: 'My Reviews', icon: <MessageSquare size={17} /> },
    { to: '/profile', label: 'Profile', icon: <UserIcon size={17} /> },
  ];

  const organizerNav: NavEntry[] = [
    { to: '/organizer/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
    { to: '/organizer/events', label: 'My Events', icon: <Calendar size={17} /> },
    { to: '/organizer/events/create', label: 'Create Event', icon: <CalendarPlus size={17} /> },
    { to: '/organizer/attendees', label: 'Attendees', icon: <Users size={17} /> },
    { to: '/organizer/profile', label: 'Profile', icon: <UserIcon size={17} /> },
  ];

  const adminNav: NavEntry[] = [
    { to: '/admin/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
    { to: '/admin/users', label: 'User Management', icon: <Users size={17} /> },
    { to: '/admin/events', label: 'Event Management', icon: <ShieldCheck size={17} /> },
    { to: '/admin/bookings', label: 'Booking Management', icon: <Ticket size={17} /> },
    { to: '/admin/seats', label: 'Seat Management', icon: <Calendar size={17} /> },
    { to: '/admin/reviews', label: 'Review Management', icon: <MessageSquare size={17} /> },
    { to: '/admin/analytics', label: 'Analytics', icon: <BarChart3 size={17} /> },
    { to: '/admin/profile', label: 'Profile', icon: <UserIcon size={17} /> },
  ];

  const navItems =
    user?.role === 'admin'
      ? adminNav
      : user?.role === 'organizer'
        ? organizerNav
        : attendeeNav;

  const portalLabel =
    user?.role === 'admin'
      ? 'Admin Portal'
      : user?.role === 'organizer'
        ? 'Organizer Portal'
        : 'Student Portal';

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'CC';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/events" className="sidebar-brand">
          <div className="brand-mark">
            <GraduationCap size={20} />
          </div>
          <div>
            <div className="brand-title">CampusConnect</div>
            <div className="brand-subtitle">{portalLabel}</div>
          </div>
        </Link>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => {
            const isActive = location.pathname === item.to;
            return (
              <Link
                key={item.label}
                to={item.to}
                className={`nav-item${isActive ? ' active' : ''}`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {user ? (
            <>
              <div className="user-chip">
                <div className="avatar">{initials}</div>
                <div className="user-meta">
                  <div className="user-name">{user.name}</div>
                  <div className="user-email">{user.email}</div>
                </div>
              </div>
              <button type="button" onClick={() => void logout()} className="logout-btn">
                <LogOut size={16} />
                Logout
              </button>
            </>
          ) : (
            <div className="stack" style={{ gap: '0.45rem' }}>
              <Link to="/login" className="btn btn-primary">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-secondary">
                Create account
              </Link>
            </div>
          )}
        </div>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  );
}
