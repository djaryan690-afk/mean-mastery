import {
  BookOpen,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { ParticlesBackground } from './ParticlesBackground';
import { PwaInstallPrompt } from './PwaInstallPrompt';

interface LayoutProps {
  children: ReactNode;
  hideNav?: boolean;
}

export function Layout({ children, hideNav = false }: LayoutProps) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStaff = profile?.role === 'teacher' || profile?.role === 'admin';

  const navLinks = isStaff
    ? [
        { to: '/teacher', label: 'Teacher Dashboard', icon: LayoutDashboard },
        { to: '/teacher/questions', label: 'Question Bank', icon: BookOpen },
      ]
    : [
        { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
        { to: '/overview', label: 'Mean Overview', icon: BookOpen },
        { to: '/quiz', label: 'Start Quiz', icon: ClipboardCheck },
      ];

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-transparent text-slate-50">
      <ParticlesBackground />
      <PwaInstallPrompt />

      {!hideNav && profile && (
        <header className="no-print sticky top-0 z-40 border-b border-blue-500/25 bg-black/80 backdrop-blur-lg">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
            <Link to={isStaff ? '/teacher' : '/dashboard'} className="focus:outline-none">
              <BrandLogo size="sm" />
            </Link>

            <nav className="hidden md:flex items-center gap-1.5">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                      active
                        ? 'gradient-brand text-white shadow-md shadow-blue-600/25'
                        : 'text-slate-300 hover:bg-blue-500/15 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex flex-col items-end mr-1">
                <span className="text-xs font-bold text-slate-100">{profile.full_name}</span>
                <span className="text-[11px] font-medium text-emerald-300/85 capitalize">
                  {profile.role === 'student'
                    ? `${profile.roll_number ?? ''} • ${profile.class_semester ?? ''}`
                    : profile.role}
                </span>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 hover:text-rose-200 transition"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="md:hidden rounded-xl border border-blue-500/30 p-2 text-blue-200"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden border-t border-blue-500/20 bg-black/95 px-4 py-3">
              <div className="mb-3 rounded-xl border border-blue-500/20 bg-zinc-900/80 p-3">
                <p className="text-sm font-bold text-slate-100">{profile.full_name}</p>
                <p className="text-xs text-emerald-300/85 capitalize">
                  {profile.role}{' '}
                  {profile.roll_number ? `• ${profile.roll_number}` : ''}{' '}
                  {profile.class_semester ? `• ${profile.class_semester}` : ''}
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                {navLinks.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                        active
                          ? 'gradient-brand text-white'
                          : 'text-slate-200 hover:bg-blue-500/15'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-rose-400 hover:bg-rose-500/15"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </header>
      )}

      <main className="relative z-10 flex-1">{children}</main>
    </div>
  );
}
