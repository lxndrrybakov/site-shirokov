import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { Login } from './components/Login';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Scheduler } from './pages/Scheduler';
import { BirthdayTracker } from './pages/BirthdayTracker';
import { Statistics } from './pages/Statistics';
import { BirthdayGreetings } from './pages/BirthdayGreetings';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
}

function OwnerRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  if (user?.role !== 'owner') {
    return <Navigate to="/dashboard" />;
  }

  return <>{children}</>;
}

function App() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={isAuthenticated ? <Navigate to="/dashboard" /> : <Login />}
        />

        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Layout>
                <Dashboard />
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/scheduler"
          element={
            <PrivateRoute>
              <Layout>
                <Scheduler />
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/birthdays"
          element={
            <PrivateRoute>
              <Layout>
                <BirthdayTracker />
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/statistics"
          element={
            <OwnerRoute>
              <Layout>
                <Statistics />
              </Layout>
            </OwnerRoute>
          }
        />

        <Route
          path="/greetings"
          element={
            <OwnerRoute>
              <Layout>
                <BirthdayGreetings />
              </Layout>
            </OwnerRoute>
          }
        />

        <Route path="/" element={<Navigate to="/dashboard" />} />
        <Route path="*" element={<Navigate to="/dashboard" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
