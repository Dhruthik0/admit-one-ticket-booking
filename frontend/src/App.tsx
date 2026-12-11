import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { BookingsPage } from './pages/BookingsPage';
import { EventsPage } from './pages/EventsPage';
import { ToastProvider } from './toast';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-4 py-2 font-semibold transition-colors ${isActive ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'}`;

/** Header + page frame for signed-in users; everyone else is sent to sign in. */
function Shell() {
  const { session, logout } = useAuth();
  const location = useLocation();
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  const isAdmin = session.user.role === 'ADMIN';

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-steel-deep bg-steel/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <NavLink to="/" className="mr-auto font-display text-xl font-extrabold sm:mr-0">
            Admit One
          </NavLink>
          <nav className="order-last flex w-full flex-wrap gap-1 sm:order-none sm:w-auto sm:flex-1" aria-label="Main">
            <NavLink to="/" end className={navClass}>
              What's on
            </NavLink>
            <NavLink to="/bookings" className={navClass}>
              My bookings
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={navClass}>
                Manage events
              </NavLink>
            )}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-ink-soft">
              {session.user.name}
              {isAdmin && ' (admin)'}
            </span>
            <button type="button" className="btn-quiet" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto focus:outline-none max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
    </div>
  );
}

function AdminOnly({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  return session?.user.role === 'ADMIN' ? children : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route element={<Shell />}>
              <Route index element={<EventsPage />} />
              <Route path="bookings" element={<BookingsPage />} />
              <Route
                path="admin"
                element={
                  <AdminOnly>
                    <AdminPage />
                  </AdminOnly>
                }
              />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
