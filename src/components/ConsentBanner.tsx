import { useEffect, useState } from 'preact/hooks';
import type { Locale } from '../i18n/config';
import { getPagePath, t } from '../i18n/utils';
import { setAnalyticsConsent } from '../lib/analytics';
import { playerStore } from '../lib/playerStore';
import {
  getConsent,
  setConsent,
  subscribeConsentChange,
  type ConsentAnalyticsStatus,
  type ConsentRecord,
} from '../lib/storage';

interface ConsentBannerProps {
  locale: Locale;
  mode?: 'banner' | 'inline';
}

function getStatusLabel(locale: Locale, consent: ConsentRecord | null): string {
  if (!consent) {
    return t(locale, 'privacy.statusUndecided');
  }
  return consent.analytics === 'granted'
    ? t(locale, 'privacy.statusGranted')
    : t(locale, 'privacy.statusDenied');
}

export default function ConsentBanner({ locale, mode = 'banner' }: ConsentBannerProps) {
  const [consent, setConsentState] = useState<ConsentRecord | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [bottomOffsetClass, setBottomOffsetClass] = useState('bottom-4');

  useEffect(() => {
    const initial = getConsent();
    setConsentState(initial);
    setHydrated(true);

    const syncPlayerOffset = () => {
      const snap = playerStore.getSnapshot();
      if (!snap.activeEpisode) {
        setBottomOffsetClass('bottom-4');
      } else if (snap.isMinimized) {
        setBottomOffsetClass('bottom-20');
      } else if (snap.hasError) {
        setBottomOffsetClass('bottom-48 md:bottom-40');
      } else {
        setBottomOffsetClass('bottom-36 md:bottom-28');
      }
    };
    syncPlayerOffset();
    const unsubPlayer = playerStore.subscribe(syncPlayerOffset);

    const handleConsentEvent = (event: Event) => {
      const detail = (event as CustomEvent<ConsentRecord | null>).detail;
      setConsentState(detail ?? getConsent());
    };

    const unsubStorage = subscribeConsentChange((next) => {
      setConsentState(next);
      setAnalyticsConsent(next?.analytics === 'granted' ? 'granted' : 'denied');
    });

    const handleDelegatedOpen = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-open-consent]')) {
        setManualOpen(true);
      }
    };

    window.addEventListener('cc:consent-change', handleConsentEvent);
    if (mode === 'banner') {
      document.addEventListener('click', handleDelegatedOpen);
    }

    return () => {
      unsubPlayer();
      unsubStorage();
      window.removeEventListener('cc:consent-change', handleConsentEvent);
      if (mode === 'banner') {
        document.removeEventListener('click', handleDelegatedOpen);
      }
    };
  }, [mode]);

  const handleDecision = (status: ConsentAnalyticsStatus) => {
    const record = setConsent(status);
    setAnalyticsConsent(status);
    setConsentState(record);
    setManualOpen(false);
    window.dispatchEvent(new CustomEvent('cc:consent-change', { detail: record }));
  };

  if (mode === 'inline') {
    return (
      <div class="space-y-4" data-privacy-consent-panel>
        <p class="m-0 text-sm text-[var(--cc-text-secondary)]">
          {t(locale, 'privacy.statusLabel')}{' '}
          <strong data-consent-status-label class="text-[var(--cc-text-primary)]">
            {getStatusLabel(locale, hydrated ? consent : null)}
          </strong>
        </p>
        <div class="flex flex-wrap gap-3">
          <button
            type="button"
            data-consent-accept
            onClick={() => handleDecision('granted')}
            class="cc-btn-primary"
          >
            {t(locale, 'consent.accept')}
          </button>
          <button
            type="button"
            data-consent-reject
            onClick={() => handleDecision('denied')}
            class="cc-btn-secondary"
          >
            {t(locale, 'consent.reject')}
          </button>
        </div>
      </div>
    );
  }

  const visible = hydrated && (consent === null || manualOpen);
  if (!visible) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label={t(locale, 'consent.bannerLabel')}
      data-consent-banner
      class={`fixed right-4 left-4 z-40 mx-auto max-w-xl rounded-[var(--cc-radius-lg)] border border-[var(--cc-border-strong)] bg-[var(--cc-bg-surface)] p-5 shadow-[var(--cc-shadow-md)] sm:left-auto ${bottomOffsetClass}`}
    >
      <p class="m-0 text-sm leading-relaxed text-[var(--cc-text-secondary)]">
        {t(locale, 'consent.message')}{' '}
        <a
          href={getPagePath(locale, 'privacy')}
          class="font-medium text-[var(--cc-accent-text)] underline underline-offset-2"
        >
          {t(locale, 'consent.learnMore')}
        </a>
        .
      </p>

      {manualOpen && (
        <p class="mt-2 mb-0 text-xs text-[var(--cc-text-muted)]">
          {t(locale, 'privacy.statusLabel')}{' '}
          <strong class="text-[var(--cc-text-primary)]">{getStatusLabel(locale, consent)}</strong>
        </p>
      )}

      <div class="mt-4 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          data-banner-reject
          onClick={() => handleDecision('denied')}
          class="cc-btn-secondary min-h-0 px-4 py-2 text-xs sm:text-sm"
        >
          {t(locale, 'consent.reject')}
        </button>
        <button
          type="button"
          data-banner-accept
          onClick={() => handleDecision('granted')}
          class="cc-btn-primary min-h-0 px-4 py-2 text-xs sm:text-sm"
        >
          {t(locale, 'consent.accept')}
        </button>
      </div>
    </aside>
  );
}
