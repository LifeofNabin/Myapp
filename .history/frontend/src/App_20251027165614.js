/**
 * FILE PATH: frontend/src/App.js
 * * The main application component, setting up routing, context providers, and protected routes.
 */
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';

// Providers
import { AuthProvider, useAuth } from './context/AuthContext'; // ⭐️ For user authentication state
import { SocketProvider } from './context/SocketContext'; // ⭐️ For real-time metrics
import { StudyProvider } from './context/StudyContext'; // ⭐️ For managing current session state

// Layout & Components
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import LoadingSpinner from './components/common/LoadingSpinner';

// Pages - Authentication
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import AuthCallbackPage from './pages/auth/AuthCallbackPage'; // For OAuth redirects

// Pages - Core
import HomePage from './pages/HomePage';
import DashboardPage from './pages/DashboardPage';
import NotFoundPage from './pages/NotFoundPage';

// Pages - Student/Self-Study
import StudySessionPage from './pages/student/StudySessionPage';
import StudentAnalyticsPage from './pages/student/StudentAnalyticsPage';
import SelfStudyRoutinesPage from './pages/student/SelfStudyRoutinesPage';

// Pages - Teacher/Group Study
import TeacherDashboardPage from './pages/teacher/TeacherDashboardPage';
import RoomManagerPage from './pages/teacher/RoomManagerPage';
import RoomMonitoringPage from './pages/teacher/RoomMonitoringPage';


// =========================================================
// Custom Protected Route Component
// Wraps routes that require a logged-in user and a specific role
// =========================================================
const ProtectedRoute = ({ allowedRoles }) => {
  const { isAuthenticated, user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingSpinner fullScreen />;
  }

  if (!isAuthenticated) {
    // Redirect unauthenticated users to the login page
    return <Navigate to="/login" replace />;
  }
  
  // Check role authorization
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    // Redirect unauthorized users to the dashboard or a 403 page
    return <Navigate to="/dashboard" replace state={{ from: "unauthorized" }} />; 
  }

  // If authenticated and authorized, render the child routes
  return <Outlet />;
};


// =========================================================
// Main Layout Component
// =========================================================
const AppLayout = () => (
  <div className="flex flex-col min-h-screen bg-gray-50">
    <Header />
    <main className="flex-grow container mx-auto p-4 sm:p-6 lg:p-8">
      <Outlet /> 
    </main>
    <Footer />
  </div>
);


// =========================================================
// Main App Component
// =========================================================
const App = () => {
  return (
    // 1. Setup AuthProvider (must be outermost context)
    <AuthProvider>
      <Router>
        {/* 2. Setup Socket and Study Providers (must be within AuthProvider) */}
        <SocketProvider>
          <StudyProvider>
            <Routes>
              
              {/* === Public Routes === */}
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />

              {/* === Protected Routes (Wrapped in Layout) === */}
              <Route element={<AppLayout />}>
                
                {/* General Protected Routes */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/analytics/:sessionId" element={<StudentAnalyticsPage />} />
                </Route>

                {/* Student-Specific Routes */}
                <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                  <Route path="/self-study" element={<SelfStudyRoutinesPage />} />
                  <Route path="/study/:sessionId" element={<StudySessionPage />} />
                </Route>

                {/* Teacher-Specific Routes */}
                <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
                  <Route path="/teacher/dashboard" element={<TeacherDashboardPage />} />
                  <Route path="/teacher/rooms" element={<RoomManagerPage />} />
                  <Route path="/teacher/monitor/:roomId" element={<RoomMonitoringPage />} />
                </Route>
              
              </Route>
              
              {/* === 404 Route === */}
              <Route path="*" element={<NotFoundPage />} />

            </Routes>
          </StudyProvider>
        </SocketProvider>
      </Router>
    </AuthProvider>
  );
};

export default App;