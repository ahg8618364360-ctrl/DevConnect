import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './components/RouteGuards';
import { useCurrentUser } from './hooks/useAuth';
import { useNotificationSocket } from './hooks/useNotifications';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((mod) => ({ default: mod.DashboardPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((mod) => ({ default: mod.ProfilePage })),
);
const ConnectionsPage = lazy(() =>
  import('./pages/ConnectionsPage').then((mod) => ({ default: mod.ConnectionsPage })),
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((mod) => ({ default: mod.NotificationsPage })),
);
const DevelopersPage = lazy(() =>
  import('./pages/DevelopersPage').then((mod) => ({ default: mod.DevelopersPage })),
);
const BlogListPage = lazy(() =>
  import('./pages/BlogListPage').then((mod) => ({ default: mod.BlogListPage })),
);
const CreateBlogPage = lazy(() =>
  import('./pages/CreateBlogPage').then((mod) => ({ default: mod.CreateBlogPage })),
);
const EditBlogPage = lazy(() =>
  import('./pages/EditBlogPage').then((mod) => ({ default: mod.EditBlogPage })),
);
const BlogDetailPage = lazy(() =>
  import('./pages/BlogDetailPage').then((mod) => ({ default: mod.BlogDetailPage })),
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-slate-600"
    >
      <Loader2 className="h-6 w-6 animate-spin text-[#1E3A8A]" aria-hidden="true" />
      <span className="sr-only">Loading page…</span>
    </div>
  );
}

function NotificationSocketBridge() {
  const { data: user } = useCurrentUser();
  useNotificationSocket(Boolean(user));
  return null;
}

export function App() {
  return (
    <>
      <NotificationSocketBridge />
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage mode="me" />
              </ProtectedRoute>
            }
          />
          <Route path="/developers" element={<DevelopersPage />} />
          <Route
            path="/connections"
            element={
              <ProtectedRoute>
                <ConnectionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/developers/:username" element={<ProfilePage mode="public" />} />
          <Route path="/blogs" element={<BlogListPage />} />
          <Route
            path="/blogs/new"
            element={
              <ProtectedRoute>
                <CreateBlogPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/blogs/:idOrSlug/edit"
            element={
              <ProtectedRoute>
                <EditBlogPage />
              </ProtectedRoute>
            }
          />
          <Route path="/blogs/:idOrSlug" element={<BlogDetailPage />} />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <RegisterPage />
              </PublicOnlyRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
