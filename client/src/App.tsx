import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './components/RouteGuards';
import { useCurrentUser } from './hooks/useAuth';
import { useNotificationSocket } from './hooks/useNotifications';
import { BlogDetailPage } from './pages/BlogDetailPage';
import { BlogListPage } from './pages/BlogListPage';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { CreateBlogPage } from './pages/CreateBlogPage';
import { DashboardPage } from './pages/DashboardPage';
import { DevelopersPage } from './pages/DevelopersPage';
import { EditBlogPage } from './pages/EditBlogPage';
import { LoginPage } from './pages/LoginPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';

function NotificationSocketBridge() {
  const { data: user } = useCurrentUser();
  useNotificationSocket(Boolean(user));
  return null;
}

export function App() {
  return (
    <>
      <NotificationSocketBridge />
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
    </>
  );
}

export default App;
