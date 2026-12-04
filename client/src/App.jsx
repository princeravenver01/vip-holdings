import React, { useEffect } from 'react';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import AdminLoginPage from './pages/AdminLoginPage';
import MasterAdminLoginPage from './pages/MasterAdminLoginPage';
import AdminDashboard from './pages/AdminDashboard';
import UserDashboard from './pages/UserDashboard';
import LandingPage from './pages/landing/LandingPage';
import { resolveAppRoute } from './routing/appRouting';

const ROLE_HOME = {
  super_admin: '/master',
  admin: '/admin',
  user: '/user',
};

function getAuthenticatedUser() {
  try {
    const raw = localStorage.getItem('vaultx_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.username && parsed.role ? parsed : null;
  } catch {
    return null;
  }
}

function ProtectedRoute({ allowedRoles, loginPath = '/login', strictRedirectToLogin = false, children }) {
  const user = getAuthenticatedUser();

  useEffect(() => {
    if (!user) {
      window.location.replace(loginPath);
      return;
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      window.location.replace(strictRedirectToLogin ? loginPath : (ROLE_HOME[user.role] || loginPath));
    }
  }, [user, allowedRoles, loginPath, strictRedirectToLogin]);

  if (!user || (allowedRoles && !allowedRoles.includes(user.role))) {
    return null;
  }

  return children;
}

export default function App() {
  const path = window.location.pathname.toLowerCase();
  const hostname = window.location.hostname.toLowerCase();
  const route = resolveAppRoute({ pathname: path, hostname });

  if (route === 'master-login') {
    return <MasterAdminLoginPage />;
  }
  if (path === '/' && new URLSearchParams(window.location.search).get('ref')) {
    return <RegisterPage />;
  }
  if (route === 'admin-login') {
    return <AdminLoginPage />;
  }
  if (route === 'login') {
    return <LoginPage />;
  }
  if (route === 'register') {
    return <RegisterPage />;
  }
  if (route === 'landing') {
    return <LandingPage />;
  }
  if (route === 'user') {
    return (
      <ProtectedRoute allowedRoles={['user', 'admin', 'super_admin']} loginPath="/login">
        <UserDashboard />
      </ProtectedRoute>
    );
  }
  if (route === 'admin') {
    return (
      <ProtectedRoute allowedRoles={['admin', 'super_admin']} loginPath="/admin/login">
        <AdminDashboard role="admin" />
      </ProtectedRoute>
    );
  }
  if (route === 'master') {
    return (
      <ProtectedRoute allowedRoles={['super_admin']} loginPath="/master/login" strictRedirectToLogin={hostname.startsWith('master.')}>
        <AdminDashboard role="super_admin" />
      </ProtectedRoute>
    );
  }

  return <RegisterPage />;
}
