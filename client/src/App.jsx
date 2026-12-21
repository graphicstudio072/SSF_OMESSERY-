import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { SettingsProvider } from './context/SettingsContext';
import RegisterPage from './pages/RegisterPage';

// Lazy-load Admin Panel so the public Registration Page never downloads Admin bundles
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));

function RouteLoader() {
  return (
    <div className="min-h-screen bg-[#1e0a36] flex items-center justify-center">
      <div
        aria-label="Loading"
        className="w-8 h-8 rounded-full border-2 border-purple-400/30 border-t-pink-400 animate-spin"
      />
    </div>
  );
}

function App() {
  return (
    <SettingsProvider>
      <Router>
        <Routes>
          {/* Public Candidate Registration Routes - No admin links */}
          <Route path="/" element={<RegisterPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/events/:slug/register" element={<RegisterPage />} />

          {/* Dedicated Protected Admin Route (code-split chunk) */}
          <Route
            path="/admin"
            element={
              <Suspense fallback={<RouteLoader />}>
                <AdminDashboardPage />
              </Suspense>
            }
          />

          {/* Fallback to Public Home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </SettingsProvider>
  );
}

export default App;
