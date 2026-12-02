import {
  BookOpen,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BrandLogo } from './BrandLogo';
import { ParticlesBackground } from './ParticlesBackground';
import { PwaInstallPrompt } from './PwaInstallPrompt';

interface LayoutProps {
  children: ReactNode;
  hideNav?: boolean;
}

export function Layout({ children, hideNav = false }: LayoutProps) {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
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
    <div className="relative min-h-screen flex flex-col bg-transparent text-slate-900 dark:text-slate-50">
      <ParticlesBackground />
      <PwaInstallPrompt />

      {!hideNav && profile && (
        <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-lg dark:border-blue-500/25 dark:bg-black/80">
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
                        : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-blue-500/15 dark:hover:text-white'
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
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {profile.full_name}
                </span>
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300/85 capitalize">
                  {profile.role === 'student'
                    ? `${profile.roll_number ?? ''} • ${profile.class_semester ?? ''}`
                    : profile.role}
                </span>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-blue-500/30 dark:bg-zinc-900/90 dark:text-blue-300 dark:hover:bg-blue-500/15 transition"
                aria-label="Toggle light or dark theme"
                title={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                <span className="hidden lg:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-500/20 transition"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="md:hidden rounded-xl border border-slate-300 p-2 text-slate-700 dark:border-blue-500/30 dark:text-blue-200"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden border-t border-slate-200 bg-white/95 px-4 py-3 dark:border-blue-500/20 dark:bg-black/95">
              <div className="mb-3 rounded-xl border border-slate-200 bg-slate-100/80 p-3 dark:border-blue-500/20 dark:bg-zinc-900/80">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {profile.full_name}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300/85 capitalize">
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
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-blue-500/15'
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
                  className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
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
