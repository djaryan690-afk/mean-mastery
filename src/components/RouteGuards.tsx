import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function FullPageLoader() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#040406] gap-3">
      <div className="h-11 w-11 rounded-2xl gradient-brand animate-pulse shadow-lg shadow-orange-600/30" />
      <p className="text-sm font-semibold text-orange-200">Loading MEAN MASTERY...</p>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!profile) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function StudentRoute({ children }: { children: ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!profile) return <Navigate to="/login" replace />;
  if (profile.role !== 'student') return <Navigate to="/teacher" replace />;
  return <>{children}</>;
}

export function StaffRoute({ children }: { children: ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!profile) return <Navigate to="/login" replace />;
  if (profile.role !== 'teacher' && profile.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}
