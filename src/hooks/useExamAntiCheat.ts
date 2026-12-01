import { useCallback, useEffect, useRef } from 'react';
import { apiFetch } from '../lib/api';
import type { QuizResult } from '../types/database';

export type AntiCheatEventType =
  | 'tab_switch'
  | 'window_blur'
  | 'copy_attempt'
  | 'paste_attempt'
  | 'context_menu'
  | 'shortcut_blocked';

interface UseExamAntiCheatOptions {
  attemptId: string | null;
  enabled: boolean;
  onWarning: (payload: {
    eventType: AntiCheatEventType;
    warningCount: number;
    warningLimit: number;
    limitExceeded: boolean;
  }) => void;
  onAutoSubmitted: (result: QuizResult) => void;
}

export function useExamAntiCheat({
  attemptId,
  enabled,
  onWarning,
  onAutoSubmitted,
}: UseExamAntiCheatOptions) {
  const lastBlurOrHideRef = useRef<number>(0);

  const reportEvent = useCallback(
    async (eventType: AntiCheatEventType, details?: string) => {
      if (!attemptId || !enabled) return;
      try {
        const res = await apiFetch<{
          recorded: boolean;
          warning_count: number;
          warning_limit: number;
          limit_exceeded: boolean;
          auto_submitted: boolean;
          result?: QuizResult;
        }>('/api/quiz/activity', {
          method: 'POST',
          body: {
            attempt_id: attemptId,
            event_type: eventType,
            details,
          },
        });

        if (res.auto_submitted && res.result) {
          onAutoSubmitted(res.result);
          return;
        }
        if (res.recorded) {
          onWarning({
            eventType,
            warningCount: res.warning_count,
            warningLimit: res.warning_limit,
            limitExceeded: res.limit_exceeded,
          });
        }
      } catch {
        // Silent failure if offline; exam UI remains responsive
      }
    },
    [attemptId, enabled, onAutoSubmitted, onWarning]
  );

  useEffect(() => {
    if (!enabled || !attemptId) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        const now = Date.now();
        if (now - lastBlurOrHideRef.current > 1500) {
          lastBlurOrHideRef.current = now;
          void reportEvent('tab_switch', 'Browser tab became hidden during active exam.');
        }
      }
    };

    const handleBlur = () => {
      const now = Date.now();
      if (now - lastBlurOrHideRef.current > 1500) {
        lastBlurOrHideRef.current = now;
        void reportEvent('window_blur', 'Browser window lost focus during active exam.');
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      void reportEvent('context_menu', 'Right-click context menu blocked.');
    };

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      void reportEvent('copy_attempt', 'Copy action blocked.');
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      void reportEvent('paste_attempt', 'Paste action blocked.');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const isBlockedShortcut =
        e.key === 'F12' ||
        (ctrlOrMeta && ['c', 'v', 'x', 'a', 'u', 's', 'p'].includes(key)) ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key));

      if (isBlockedShortcut) {
        e.preventDefault();
        void reportEvent('shortcut_blocked', `Blocked shortcut: ${e.key}`);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [attemptId, enabled, reportEvent]);
}
