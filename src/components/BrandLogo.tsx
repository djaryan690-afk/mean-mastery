import { motion } from 'framer-motion';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function BrandLogo({ size = 'md', showTagline = false }: BrandLogoProps) {
  const iconBox =
    size === 'sm' ? 'h-9 w-9 rounded-xl' : size === 'lg' ? 'h-14 w-14 rounded-2xl' : 'h-11 w-11 rounded-xl';
  const titleSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl';

  return (
    <div className="flex items-center gap-3 select-none">
      <motion.div
        whileHover={{ rotate: 4, scale: 1.04 }}
        className={`${iconBox} gradient-brand flex items-center justify-center shadow-lg shadow-blue-600/30 shrink-0`}
      >
        <svg viewBox="0 0 64 64" className="h-3/4 w-3/4" fill="none" aria-hidden="true">
          <rect x="18" y="14" width="28" height="4.5" rx="2.25" fill="white" />
          <path
            d="M20 25 L32 37 L44 25"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20 49 L32 37 L44 49"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="16" r="3.5" fill="#34d399" />
        </svg>
      </motion.div>
      <div className="leading-tight">
        <div className={`${titleSize} font-display font-bold tracking-tight`}>
          <span className="bg-gradient-to-r from-blue-600 via-emerald-500 to-rose-500 dark:from-blue-400 dark:via-emerald-400 dark:to-rose-400 bg-clip-text text-transparent">
            MEAN
          </span>{' '}
          <span className="text-slate-900 dark:text-slate-100">MASTERY</span>
        </div>
        {showTagline && (
          <p className="text-xs font-medium text-slate-600 dark:text-blue-300/80">
            Arithmetic Mean Learning &amp; Assessment
          </p>
        )}
      </div>
    </div>
  );
}
