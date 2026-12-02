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
  onPrivacyShield?: (reason: string) => void;
}

export function useExamAntiCheat({
  attemptId,
  enabled,
  onWarning,
  onAutoSubmitted,
  onPrivacyShield,
}: UseExamAntiCheatOptions) {
  const lastBlurOrHideRef = useRef<number>(0);
  const lastShortcutRef = useRef<number>(0);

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
        onPrivacyShield?.('Screen protected: tab switch or screen capture detected.');
        const now = Date.now();
        if (now - lastBlurOrHideRef.current > 1500) {
          lastBlurOrHideRef.current = now;
          void reportEvent('tab_switch', 'Browser tab became hidden during active exam.');
        }
      }
    };

    const handleBlur = () => {
      onPrivacyShield?.('Screen protected: window lost focus (screenshots and overlays are restricted).');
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

    const handleScreenshotOrShortcut = (e: KeyboardEvent) => {
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const key = (e.key || '').toLowerCase();
      const isPrintScreen = e.key === 'PrintScreen' || e.code === 'PrintScreen' || key === 'snapshot';
      const isSnipCombo =
        (e.metaKey || e.ctrlKey) && e.shiftKey && ['s', '3', '4', '5', '6'].includes(key);

      const isBlockedShortcut =
        isPrintScreen ||
        isSnipCombo ||
        e.key === 'F12' ||
        (ctrlOrMeta && ['c', 'v', 'x', 'a', 'u', 's', 'p'].includes(key)) ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key));

      if (isBlockedShortcut) {
        e.preventDefault();
        if (isPrintScreen || isSnipCombo || key === 'p') {
          onPrivacyShield?.('Screenshot / print capture blocked and logged.');
          try {
            void navigator.clipboard?.writeText?.('');
          } catch {
            // Clipboard permission optional
          }
        }
        const now = Date.now();
        if (now - lastShortcutRef.current > 800) {
          lastShortcutRef.current = now;
          const label = isPrintScreen || isSnipCombo ? 'Screenshot attempt' : e.key;
          void reportEvent('shortcut_blocked', `Blocked shortcut: ${label}`);
        }
      }
    };

    const handleBeforePrint = () => {
      onPrivacyShield?.('Printing and PDF capture are restricted during the exam.');
      void reportEvent('shortcut_blocked', 'Print capture attempt blocked.');
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('beforeprint', handleBeforePrint);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('keydown', handleScreenshotOrShortcut);
    document.addEventListener('keyup', handleScreenshotOrShortcut);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('beforeprint', handleBeforePrint);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('keydown', handleScreenshotOrShortcut);
      document.removeEventListener('keyup', handleScreenshotOrShortcut);
    };
  }, [attemptId, enabled, onPrivacyShield, reportEvent]);
}
