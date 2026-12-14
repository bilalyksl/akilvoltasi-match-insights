import terms from './catalogTerms.json' with { type: 'json' };
import { getLanguage } from './i18n.js';

/** Presentation only for official catalog text. Never use for player names, chat,
 * submitted form values, purchase snapshots or consent evidence. Unknown custom
 * catalog entries retain the administrator's original wording. */
export function localizeCatalogText(text, language = getLanguage()) {
  return language === 'en' && typeof text === 'string' ? terms[text] ?? text : text;
}
