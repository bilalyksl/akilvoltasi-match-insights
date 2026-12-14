import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { applyAccountLanguage, getLanguagePreference, subscribeLanguagePreference, t, useLanguage } from '../lib/i18n';

export default function AccountLanguageSync({ user }) {
  useLanguage();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setFailed(false);
    if (!user || user.is_anonymous) return;
    let active = true;
    let saved = user.user_metadata?.preferred_language;
    applyAccountLanguage(saved);
    // Serialize updates: rapid switching must not save the older choice last.
    let pending = Promise.resolve();
    const persist = next => {
      pending = pending.then(async () => {
        if (!active || next === saved) return;
        try {
          const { error } = await supabase.auth.updateUser({ data: { preferred_language: next } });
          if (error) throw error;
          saved = next;
          if (active) setFailed(false);
        } catch { if (active) setFailed(true); }
      });
    };
    const choice = getLanguagePreference();
    if (choice) persist(choice);
    const unsubscribe = subscribeLanguagePreference(persist);
    return () => { active = false; unsubscribe(); };
  }, [user?.id, retry]);
  return failed ? <div role="status" className="bg-slate-900 text-white text-sm p-2 text-center">
    {t('Dil bu tarayıcıda kaydedildi; hesabına kaydedilemedi.', 'Language saved in this browser, but could not be saved to your account.')}{' '}
    <button className="underline" onClick={() => setRetry(value => value + 1)}>{t('Tekrar dene', 'Retry')}</button>
  </div> : null;
}
