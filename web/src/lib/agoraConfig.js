/**
 * Agora kanal UID = koltuk numarası (1–6). İzleyiciler yüksek aralıkta.
 */
export function getCompetitorAgoraUid(seatNumber) {
  const seat = Number(seatNumber);
  if (!seat || seat < 1 || seat > 6) return null;
  return seat;
}

export function getAgoraAppId() {
  const id = import.meta.env.VITE_AGORA_APP_ID?.trim();
  return id || null;
}

export function getAgoraToken() {
  return null;
}

export function isAgoraConfigured() {
  return Boolean(getAgoraAppId());
}
