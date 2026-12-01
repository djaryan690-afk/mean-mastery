import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import type { Profile } from '../types/database';

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  signInStudent: (rollNumber: string, classSemester: string) => Promise<Profile>;
  signInTeacher: (accessKey: string) => Promise<Profile>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<Profile | null>;
  markOverviewCompleted: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(() => Boolean(getAuthToken()));

  const refreshProfile = useCallback(async (): Promise<Profile | null> => {
    if (!getAuthToken()) {
      setProfile(null);
      return null;
    }
    try {
      const res = await apiFetch<{ profile: Profile }>('/api/auth/me');
      setProfile(res.profile);
      return res.profile;
    } catch {
      setAuthToken(null);
      setProfile(null);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!getAuthToken()) {
      return;
    }
    let mounted = true;
    apiFetch<{ profile: Profile }>('/api/auth/me')
      .then((res) => {
        if (mounted) setProfile(res.profile);
      })
      .catch(() => {
        setAuthToken(null);
        if (mounted) setProfile(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const signInStudent = async (rollNumber: string, classSemester: string): Promise<Profile> => {
    const res = await apiFetch<{ token: string; profile: Profile }>('/api/auth/student-login', {
      method: 'POST',
      body: { roll_number: rollNumber, class_semester: classSemester },
    });
    setAuthToken(res.token);
    setProfile(res.profile);
    return res.profile;
  };

  const signInTeacher = async (accessKey: string): Promise<Profile> => {
    const res = await apiFetch<{ token: string; profile: Profile }>('/api/auth/teacher-login', {
      method: 'POST',
      body: { access_key: accessKey },
    });
    setAuthToken(res.token);
    setProfile(res.profile);
    return res.profile;
  };

  const signOut = async () => {
    setAuthToken(null);
    setProfile(null);
  };

  const markOverviewCompleted = async () => {
    if (!profile || profile.overview_completed_at) return;
    const res = await apiFetch<{ profile: Profile }>('/api/auth/overview-complete', {
      method: 'POST',
    });
    setProfile(res.profile);
  };

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        signInStudent,
        signInTeacher,
        signOut,
        refreshProfile,
        markOverviewCompleted,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
