import messages from './systemMessages.json' with { type: 'json' };
import { getLanguage } from './i18n.js';
// Only use for application errors, never for chat, player names or other user text.
export function localizeSystemMessage(message, language = getLanguage()) {
  const turkishCodes = {AUTH_REQUIRED:'Devam etmek için giriş yap.',MEMBER_REQUIRED:'Üye girişi gerekli.',GAME_ACCESS_BLOCKED:'Oyuna erişimin engellendi.',HOST_REQUIRED:'Bu işlemi yalnızca oda sahibi yapabilir.',INVALID_CONTENT_LANGUAGE:'Türkçe veya İngilizce seç.',ROOM_LANGUAGE_LOCKED:'Oyun başladıktan sonra soru dili değiştirilemez.',ENGLISH_WORD_AI_UNAVAILABLE:'İngilizce kelime oyunlarında AI soruları henüz kullanılamıyor.'};
  if (language === 'tr' && turkishCodes[message]) return turkishCodes[message];
  if (language !== 'en' || typeof message !== 'string') return message;
  return messages[message] ?? messages[message.replace(/\.$/,'')] ?? message;
}
