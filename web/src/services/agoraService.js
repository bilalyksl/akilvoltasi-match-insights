import { t } from '../lib/i18n.js';
import { getAgoraAppId, getCompetitorAgoraUid } from '../lib/agoraConfig';
let sdkPromise;
function loadAgora() {
  sdkPromise ??= import('agora-rtc-sdk-ng').then(module => module.default).catch(error => { sdkPromise = undefined; throw error; });
  return sdkPromise;
}

export async function createAgoraClient() {
  const AgoraRTC = await loadAgora();
  return AgoraRTC.createClient({
    // Roles (host/audience) için "live" mod kullanılır.
    mode: 'live',
    codec: 'vp8',
  });
}

/**
 * Kanaldan ayrıl, dinleyicileri kaldır, yayını durdur (zombi bağlantı önleme).
 * @param {import('agora-rtc-sdk-ng').IAgoraRTCClient} client
 * @param {import('agora-rtc-sdk-ng').ILocalTrack[]} [publishedTracks]
 */
export async function leaveAgoraClient(client, publishedTracks = []) {
  if (!client) return;

  const tracks = publishedTracks.filter(Boolean);

  try {
    if (tracks.length > 0) {
      await client.unpublish(tracks);
    }
  } catch {
    /* ignore */
  }

  try {
    client.removeAllListeners();
  } catch {
    /* ignore */
  }

  try {
    if (client.connectionState !== 'DISCONNECTED') {
      await client.leave();
    }
  } catch {
    /* ignore */
  }

  await unpublishAndCloseTracks(tracks);
}

/** @alias leaveAgoraClient */
export const leaveChannel = leaveAgoraClient;

/**
 * @param {{
 *   channelName: string;
 *   uid: number;
 *   role: 'host' | 'audience';
 * }} params
 * @returns {Promise<import('agora-rtc-sdk-ng').IAgoraRTCClient>}
 */
export async function joinAgoraChannel({ channelName, uid, role }) {
  const appId = getAgoraAppId();
  if (!appId) {
    throw new Error(t("VITE_AGORA_APP_ID tanımlı değil (.env).","Video calling is not configured."));
  }

  const client = await createAgoraClient();

  // Subscribe/publish davranışı client role'a bağlıdır; setClientRole join'den önce olmalı.
  // Bazı SDK sürümlerinde setClientRole mode uyumsuzsa throw edebilir; akışı bozmayalım.
  try {
    if (role && typeof client.setClientRole === 'function') {
      await client.setClientRole(role);
    }
  } catch (err) {
    console.warn('Agora setClientRole failed:', err);
  }
  // Proje testing mode (tokenless) çalıştığı için token parametresi bilerek null gönderilir.
  await client.join(appId, channelName, null, uid);
  return client;
}

/**
 * Yarışmacı: kamera + mikrofon yayını.
 * @param {import('agora-rtc-sdk-ng').IAgoraRTCClient} client
 */
export async function publishCameraAndMic(client) {
  const AgoraRTC = await loadAgora();
  const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks(
    { encoderConfig: 'speech_standard' },
    {
      encoderConfig: {
        width: 640,
        height: 360,
        frameRate: 15,
        bitrateMin: 400,
        bitrateMax: 800,
      },
    }
  );

  await client.publish([audioTrack, videoTrack]);
  return { audioTrack, videoTrack };
}

/**
 * @param {import('agora-rtc-sdk-ng').ILocalTrack[]} tracks
 */
export async function unpublishAndCloseTracks(tracks) {
  await Promise.all(
    tracks
      .filter(Boolean)
      .map(async (track) => {
        try {
          track.stop();
          track.close();
        } catch {
          /* ignore */
        }
      })
  );
}

export { getCompetitorAgoraUid };
