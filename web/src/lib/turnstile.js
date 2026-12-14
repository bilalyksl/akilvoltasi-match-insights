import { t } from './i18n.js';
import { useCallback, useRef, useState } from 'react';

// A public widget identifier. The secret belongs only in Supabase Auth settings.
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
export const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptRequest;

export function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptRequest) return scriptRequest;
  scriptRequest = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    const timer = setTimeout(() => fail(), 15000);
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      scriptRequest = undefined;
      reject(new Error(t("Güvenlik doğrulaması yüklenemedi. Bağlantını kontrol edip tekrar dene.","Security verification could not load. Check your connection and try again.")));
    };
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      if (!window.turnstile) { fail(); return; }
      resolve(window.turnstile);
    };
    document.head.appendChild(script);
  });
  return scriptRequest;
}

export function requireCaptchaToken(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error(t("Devam etmek için güvenlik doğrulamasını tamamla.","Complete the security verification to continue."));
  }
  return token;
}

export function useTurnstile() {
  const [token, setToken] = useState('');
  const [generation, setGeneration] = useState(0);
  const current = useRef('');
  const deadline = useRef(0);
  const onToken = useCallback(value => { current.current = value; deadline.current = value ? Date.now() + 295000 : 0; setToken(value); }, []);
  const reset = useCallback(() => { onToken(''); setGeneration(n => n + 1); }, [onToken]);
  const takeToken = useCallback(() => {
    if (Date.now() >= deadline.current) { onToken(''); throw new Error(t("Doğrulamanın süresi doldu. Yeniden doğrulayıp tekrar dene.","Verification expired. Verify again and retry.")); }
    const value = requireCaptchaToken(current.current);
    // Every Auth request consumes its token, even when credentials are invalid.
    onToken('');
    return value;
  }, [onToken]);
  return { ready: Boolean(token), generation, onToken, reset, takeToken };
}
