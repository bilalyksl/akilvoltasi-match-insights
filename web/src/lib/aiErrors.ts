import { t } from './i18n.js';
export function aiErrorMessage(message: string): string {
  if (/yapılandırılmamış|GEMINI_|AI_UNAVAILABLE/.test(message)) return t('Özel soru hazırlama şu anda kullanılamıyor. Coinlerin iade edildi. Biraz sonra tekrar deneyebilir veya AI kapalı yeni bir lobi kurabilirsin.', 'Custom questions are currently unavailable. Your coins have been refunded. Try again later or create a lobby with AI disabled.');
  if (/non-2xx|Failed to fetch|NetworkError/i.test(message)) return t('Soru servisine ulaşılamadı. Bağlantını ve lobi durumunu kontrol edip tekrar dene.', 'Could not reach the question service. Check your connection and lobby status, then try again.');
  return message;
}
