declare global {
  interface Window {
    VectoriaNative?: {
      isNativeApk?: () => boolean;
      openExternalUrl?: (url: string) => void;
      consumePendingAuth?: () => string;
      vibrate?: (ms: number) => void;
    };
    onVectoriaBack?: () => boolean;
    onVectoriaAuthCallback?: (idToken: string, accessToken: string) => void;
  }
}

/**
 * Triggers native Android vibration inside the APK (via @JavascriptInterface)
 * or falls back cleanly to navigator.vibrate on mobile browsers.
 */
export function triggerHaptic(kind: 'tap' | 'crit' | 'tower' | 'error'): void {
  if (typeof window === 'undefined') return;
  const ms = kind === 'tower' ? 70 : kind === 'crit' ? 40 : kind === 'error' ? 50 : 16;
  try {
    if (window.VectoriaNative?.vibrate) {
      window.VectoriaNative.vibrate(ms);
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore unsupported environments
  }
}
