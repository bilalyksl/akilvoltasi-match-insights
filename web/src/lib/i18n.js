import { useSyncExternalStore } from 'react';

export const LANGUAGE_KEY = 'akilvoltasi.language';
export const isLanguage = value => value === 'tr' || value === 'en';
function readPreference() {
  try { const value = localStorage.getItem(LANGUAGE_KEY); return isLanguage(value) ? value : null; } catch { return null; }
}
let preference = readPreference();
export const DEFAULT_LANGUAGE = 'en';
let language = preference ?? DEFAULT_LANGUAGE;
const listeners = new Set();
const preferenceListeners = new Set();
export const getLanguage = () => language;
export const getLanguagePreference = () => preference;
export function subscribeLanguage(listener) { listeners.add(listener); return () => listeners.delete(listener); }
export function subscribeLanguagePreference(listener) { preferenceListeners.add(listener); return () => preferenceListeners.delete(listener); }
function publish(next) {
  language = next;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language;
    document.querySelector('link[rel="manifest"]')?.setAttribute('href', language === 'tr' ? '/manifest.webmanifest' : '/manifest-en.webmanifest');
    document.title = language === 'tr' ? 'AkılVoltası — Bilgi Yarışması' : 'AkılVoltası — Multiplayer Trivia';
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
    document.querySelector('meta[name="description"]')?.setAttribute('content', language === 'tr'
      ? 'AkılVoltası: Arkadaşlarınla canlı bilgi yarışması. Bilgini, hızını ve stratejini konuştur.'
      : 'AkılVoltası: Live trivia with friends. Put your knowledge, speed and strategy to the test.');
  }
  listeners.forEach(listener => listener());
}
/** A manual selection takes precedence over account settings. */
export function setLanguage(next) {
  if (!isLanguage(next)) return;
  preference = next;
  try { localStorage.setItem(LANGUAGE_KEY, next); } catch { /* Session choice still works. */ }
  publish(next);
  preferenceListeners.forEach(listener => listener(next));
}
/** Account preferences apply only when this browser has no explicit choice. */
export function applyAccountLanguage(next) {
  if (!isLanguage(next) || preference) return;
  preference = next;
  try { localStorage.setItem(LANGUAGE_KEY, next); } catch { /* Optional storage. */ }
  publish(next);
}
export async function initializeLanguage() {
  publish(language);
  return language;
}
export function useLanguage() { return useSyncExternalStore(subscribeLanguage, getLanguage, () => DEFAULT_LANGUAGE); }
export function t(turkish, english, values = {}) {
  const text = language === 'en' && typeof english === 'string' ? english : turkish;
  return String(text ?? '').replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);
}
export function useTranslation() { return { language: useLanguage(), t, setLanguage }; }
export const getLocale = () => language === 'tr' ? 'tr-TR' : 'en-US';
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key !== LANGUAGE_KEY || !isLanguage(event.newValue)) return;
  preference = event.newValue;
  publish(event.newValue);
});
