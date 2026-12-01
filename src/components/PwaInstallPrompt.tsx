import { Download, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem('mean_mastery_pwa_dismissed') === '1'
  );
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  if (isStandalone || dismissed || !deferredPrompt) {
    return null;
  }

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem('mean_mastery_pwa_dismissed', '1');
    setDismissed(true);
  };

  return (
    <div className="no-print border-b border-violet-200/70 bg-gradient-to-r from-violet-600/10 via-blue-600/10 to-cyan-500/10 px-4 py-2.5 dark:border-violet-800/40">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-800 dark:text-slate-100">
          <Smartphone className="h-4 w-4 text-violet-600 dark:text-cyan-400 shrink-0" />
          <span>
            Install <strong>MEAN MASTERY</strong> on your device for full-screen mobile access.
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center gap-1.5 rounded-xl gradient-brand px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition"
          >
            <Download className="h-3.5 w-3.5" />
            Install App
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            aria-label="Dismiss install banner"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
