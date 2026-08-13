import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, CaptchaConfig, CaptchaPayload } from '../api/client';
import { BRASS, BRASS_DIM, INK, LINE, PAPER, STAMP_RED } from './UI';
import { Loader2, RefreshCw, ShieldCheck } from 'lucide-react';

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface CaptchaFieldProps {
  onChange: (payload: CaptchaPayload | null) => void;
  resetKey?: number;
  theme?: 'dark' | 'light';
}

export const CaptchaField: React.FC<CaptchaFieldProps> = ({
  onChange,
  resetKey = 0,
  theme = 'dark',
}) => {
  const [config, setConfig] = useState<CaptchaConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [challengeQuestion, setChallengeQuestion] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const turnstileRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  const loadChallenge = useCallback(async () => {
    setError(null);
    try {
      const challenge = await api.getCaptchaChallenge();
      setChallengeQuestion(challenge.question);
      setChallengeToken(challenge.captchaToken);
      setChallengeAnswer('');
      onChange(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load security challenge.');
      onChange(null);
    }
  }, [onChange]);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextConfig = await api.getCaptchaConfig();
      setConfig(nextConfig);
      if (nextConfig.provider === 'challenge') {
        await loadChallenge();
      } else {
        onChange(null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load CAPTCHA settings.');
      onChange(null);
    } finally {
      setLoading(false);
    }
  }, [loadChallenge, onChange]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (!config || config.provider !== 'turnstile' || !turnstileRef.current) return;

    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile || !config.siteKey) return;

      if (widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }

      turnstileRef.current.innerHTML = '';
      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: config.siteKey,
        theme,
        callback: (token: string) => onChange({ captchaToken: token }),
        'expired-callback': () => onChange(null),
        'error-callback': () => onChange(null),
      });
    };

    if (window.turnstile) {
      renderWidget();
      return () => {
        cancelled = true;
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
      };
    }

    const existing = document.querySelector('script[data-turnstile-script="true"]') as HTMLScriptElement | null;
    const script = existing || document.createElement('script');
    if (!existing) {
      script.setAttribute('data-turnstile-script', 'true');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener('load', renderWidget);

    return () => {
      cancelled = true;
      script.removeEventListener('load', renderWidget);
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [config, onChange, resetKey, theme]);

  useEffect(() => {
    if (!config || config.provider !== 'challenge') return;
    loadChallenge();
  }, [config, loadChallenge, resetKey]);

  useEffect(() => {
    if (config?.provider !== 'challenge') return;
    if (!challengeToken || !challengeAnswer.trim()) {
      onChange(null);
      return;
    }
    onChange({ captchaToken: challengeToken, captchaAnswer: challengeAnswer.trim() });
  }, [challengeAnswer, challengeToken, config, onChange]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs" style={{ color: BRASS_DIM }}>
        <Loader2 size={14} className="animate-spin" />
        Loading security verification…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-sm border px-3 py-2 text-xs" style={{ borderColor: STAMP_RED, color: STAMP_RED }}>
        {error}
      </div>
    );
  }

  if (!config?.required) return null;

  return (
    <div
      className="rounded-sm border px-3 py-3"
      style={{
        borderColor: LINE,
        background: theme === 'dark' ? 'rgba(176,129,46,0.08)' : PAPER,
      }}
    >
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: theme === 'dark' ? PAPER : INK }}>
        <ShieldCheck size={14} style={{ color: BRASS }} />
        Security verification
      </div>

      {config.provider === 'turnstile' ? (
        <div ref={turnstileRef} />
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium" style={{ color: theme === 'dark' ? PAPER : INK }}>
            What is {challengeQuestion}?
            <input
              type="text"
              inputMode="numeric"
              className="ledger-input mt-1 block w-28 px-2.5 py-1.5 text-sm rounded-sm"
              value={challengeAnswer}
              onChange={(e) => setChallengeAnswer(e.target.value)}
              placeholder="Answer"
              autoComplete="off"
            />
          </label>
          <button
            type="button"
            onClick={loadChallenge}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold rounded-sm border"
            style={{ borderColor: BRASS_DIM, color: theme === 'dark' ? PAPER : INK }}
          >
            <RefreshCw size={12} /> New challenge
          </button>
        </div>
      )}
    </div>
  );
};
