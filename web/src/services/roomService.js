import { t } from '../lib/i18n.js';
import {
  BEN_BILIRIM_DEFAULT_DIFFICULTY,
  BEN_BILIRIM_DEFAULT_QUESTION_TIME,
} from '../constants/benBilirim';
import { normalizeCategory } from '../constants/gameOptions';
import { ROOM_CLOSED_BROADCAST_EVENT } from '../constants/gameResults';
import { supabase } from '../lib/supabaseClient';
import { getCurrentUser, isRegisteredUser } from './authService';
import { BEN_BILIRIM_ROUND_REVEAL_EVENT } from './benBilirimRoundSync';

export const THROW_TOMATO_EVENT = 'throw_tomato';

const ROOM_PLAYERS_SELECT =
  'id, room_id, user_id, role, seat_number, display_name, avatar_url, score, current_question_index, selected_option_index, state, domates_hakki, active_debuff, joined_at';

/**
 * @param {{
 *   category: string;
 *   questionTimeSeconds: number;
 *   totalQuestions: number;
 *   displayName: string;
 *   hostUserId: string;
 *   avatarUrl?: string | null;
 *   gameMode?: string;
 *   totalGameSeconds?: number | null;
 *   camerasEnabled?: boolean;
 *   difficulty?: number;
 *   totalLetters?: number;
 *   requestId?: string;
 *   isPublic?: boolean;
 *   entryFee?: number;
 *   aiEnabled?: boolean;
 *   riskTurnBased?: boolean;
 * }} params
 */
export async function createRoom({
  category,
  questionTimeSeconds = null,
  totalQuestions,
  displayName,
  hostUserId,
  avatarUrl = null,
  gameMode = 'classic',
  totalGameSeconds = null,
  camerasEnabled = false,
  difficulty = 1,
  totalLetters = 10,
  isPublic = false,
  entryFee = 0,
  aiEnabled = false,
  riskTurnBased = false,
  requestId,
}) {
  if (!isRegisteredUser(await getCurrentUser())) throw new Error(t('Bu özellik için üye olmalısın.', 'You need a member account to use this feature.'));
  const normalizedCategory = normalizeCategory(category);
  const resolvedDifficulty =
    gameMode === 'ben_bilirim'
      ? difficulty ?? BEN_BILIRIM_DEFAULT_DIFFICULTY
      : difficulty;
  const resolvedQuestionTimeSeconds =
    gameMode === 'ben_bilirim'
      ? (questionTimeSeconds ?? BEN_BILIRIM_DEFAULT_QUESTION_TIME)
      : (questionTimeSeconds ?? 15);

  const seconds = gameMode === 'speedrun' ? Number(totalGameSeconds ?? 60) : null;
  if (seconds !== null && (!Number.isInteger(seconds) || seconds < 60 || seconds > 600)) {
    throw new Error(t('Oyun süresi 60–600 saniye arasında tam sayı olmalıdır.', 'Game duration must be a whole number between 60 and 600 seconds.'));
  }
  const { data: room, error } = await supabase.rpc('create_room_atomic', {
    p_request_id: requestId || crypto.randomUUID(),
    p_settings: {
      category: normalizedCategory, question_time_seconds: resolvedQuestionTimeSeconds,
      total_questions: totalQuestions, game_mode: gameMode, total_game_seconds: seconds,
      cameras_enabled: Boolean(camerasEnabled), difficulty: resolvedDifficulty,
      total_letters: gameMode === 'ben_bilirim' ? totalLetters : 10,
      is_public: Boolean(isPublic), entry_fee: Number(entryFee), ai_enabled: Boolean(aiEnabled),
      risk_turn_based: Boolean(riskTurnBased), display_name: displayName, avatar_url: avatarUrl || null,
    },
  });
  if (error) throw error;
  const me = await getMyRoomPlayer(room.id, hostUserId);
  if (!me) throw new Error(t('Oda üyeliği doğrulanamadı. Oturumunuzu kontrol edin.', 'Could not verify room membership. Check your session.'));

  return room;
}

/**
 * @param {string} lobbyCode
 * @param {{ displayName: string; userId: string; avatarUrl?: string | null; asSpectator?: boolean; isRegistered?: boolean }} options
 */
export async function joinRoom(lobbyCode, {
  displayName,
  userId,
  avatarUrl = null,
  asSpectator = false,
  isRegistered = false,
}) {
  if (!userId || typeof lobbyCode !== 'string' || !lobbyCode.trim()) throw new Error(t('Geçerli bir lobi kodu ve oturum gerekli.', 'A valid lobby code and an active session are required.'));
  const code = lobbyCode.trim().toUpperCase();

  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select('*')
    .eq('lobby_code', code)
    .eq('status', 'waiting')
    .maybeSingle();

  if (roomError) throw roomError;
  if (!room) throw new Error(t('Lobi bulunamadı veya oyun zaten başlamış.', 'The lobby could not be found or the game has already started.'));
  if (Number(room.entry_fee) > 0 && !isRegisteredUser(await getCurrentUser())) {
    throw new Error(t('Büyük Rest lobisine katılmak için üye olmalısın.', 'A member account is required to join this high-stakes lobby.'));
  }

  const { data: existing, error: existingError } = await supabase
    .from('room_players')
    .select('id')
    .eq('room_id', room.id)
    .eq('user_id', userId)
    .maybeSingle();

  if (existingError) throw existingError;
  if (existing) {
    return { room, alreadyJoined: true };
  }

  if (!asSpectator && room.cameras_enabled && !isRegistered) {
    throw new Error(
      t('Bu lobi kameralı. Yarışmacı olmak için üye girişi yapmalısınız; izleyici olarak katılabilirsiniz.', 'This lobby uses cameras. Sign in as a member to play or join as a spectator.')
    );
  }

  let insertPayload;

  if (asSpectator) {
    insertPayload = {
      room_id: room.id,
      user_id: userId,
      role: 'spectator',
      seat_number: null,
      display_name: displayName,
      avatar_url: avatarUrl || null,
      state: 'idle',
    };
  } else {
    const joined = await joinRoomAsPlayer(room.id, displayName, avatarUrl, userId);
    if (!joined) {
      throw new Error(t('Oyuncu olarak katılınamadı.', 'Could not join as a player.'));
    }
    return { room, alreadyJoined: false };
  }

  const { error: joinError } = await supabase.rpc('join_room_spectator', {
    p_room_id: insertPayload.room_id, p_display_name: displayName, p_avatar_url: avatarUrl || null,
  });

  if (joinError) throw joinError;

  return { room, alreadyJoined: false };
}

/**
 * @param {string} roomId
 */
/**
 * Ben Bilirim lobisinde toplam harf sayısı (yalnızca host, waiting).
 * @param {string} roomId
 * @param {number} totalLetters
 */
export async function updateBenBilirimTotalLetters(roomId, totalLetters) {
  const { data, error } = await supabase
    .from('rooms')
    .update({ total_letters: totalLetters })
    .eq('id', roomId)
    .eq('status', 'waiting')
    .eq('game_mode', 'ben_bilirim')
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Ben Bilirim lobisinde soru başına süre (yalnızca host, waiting).
 * @param {string} roomId
 * @param {number} questionTimeSeconds
 */
export async function updateBenBilirimQuestionTime(roomId, questionTimeSeconds) {
  const { data, error } = await supabase
    .from('rooms')
    .update({ question_time_seconds: questionTimeSeconds })
    .eq('id', roomId)
    .eq('status', 'waiting')
    .eq('game_mode', 'ben_bilirim')
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getRoomById(roomId) {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  if (error) throw error;
  return data;
}

/**
 * @param {string} roomId
 */
export async function getRoomPlayers(roomId) {
  const { data, error } = await supabase
    .from('room_players')
    .select(`
      ${ROOM_PLAYERS_SELECT}
    `)
    .eq('room_id', roomId)
    .order('seat_number', { ascending: true, nullsFirst: false });

  if (error) throw error;

  // Fetch profiles separately to avoid JOIN issues
  if (!data?.length) return [];
  const userIds = [...new Set(data.map(p => p.user_id))];
  const { data: profilesData, error: profilesError } = await supabase
    .from('profiles')
    .select('id, equipped_frame, equipped_title')
    .in('id', userIds);

  if (profilesError) {
    console.warn('[roomService] Failed to fetch profiles for cosmetics:', profilesError);
  }

  const profilesMap = new Map(
    (profilesData ?? []).map(p => [p.id, p])
  );

  // Process equipped items from profiles to add equipped_frame and equipped_title to each player
  const playersWithCosmetics = (data ?? []).map(player => {
    const profile = profilesMap.get(player.user_id) || {};

    return {
      ...player,
      equipped_title: profile.equipped_title || null,
      equipped_frame: profile.equipped_frame || null,
    };
  });

  return playersWithCosmetics;
}

/**
 * @param {string} roomId
 * @param {string} userId
 */
export async function getMyRoomPlayer(roomId, userId) {
  const { data, error } = await supabase
    .from('room_players')
    .select(ROOM_PLAYERS_SELECT)
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * Lobiden ayrılır (room_players satırını siler).
 * @param {string} roomPlayerId
 */
export async function leaveRoom(roomPlayerId) {
  if (!roomPlayerId) return;

  const { error } = await supabase
    .from('room_players')
    .delete()
    .eq('id', roomPlayerId);

  if (error) throw error;
}

/**
 * Bekleme lobisinde son aktivite zamanını günceller (hareketsizlik sayacı sıfırlama).
 * @param {string} roomId
 */
export async function touchLobbyActivity(roomId) {
  if (!roomId) return;

  const { error } = await supabase.rpc('touch_lobby_activity', {
    p_room_id: roomId,
  });

  if (error) {
    console.warn('[roomService] touch_lobby_activity:', error.message);
  }
}

/**
 * 3 dk hareketsizlik sonrası odayı veritabanından siler (CASCADE: room_players, player_answers).
 * user_solved_questions etkilenmez.
 * @param {string} roomId
 * @returns {Promise<boolean>} Silindiyse true
 */
export async function closeLobbyForInactivity(roomId) {
  if (!roomId) return false;

  const { data, error } = await supabase.rpc('close_lobby_inactivity', {
    p_room_id: roomId,
  });

  if (error) throw error;
  return Boolean(data);
}

const FORCE_RECONNECT_DELAY_MS = 1000;
const REALTIME_LOG_PREFIX = '[realtime:lobby]';

/**
 * Hafızadaki tüm hayalet (ghost) kanalları temizler
 * @param {string} [roomId] - Belirli bir oda için temizleme (opsiyonel)
 */
export function cleanupGhostChannels(roomId = null) {
  try {
    const allChannels = supabase.getChannels();
    allChannels.forEach((ch) => {
      const shouldRemove = roomId
        ? ch.topic === `realtime:room:${roomId}`
        : ch.topic?.startsWith('realtime:room:');
      if (shouldRemove) {
        console.warn(REALTIME_LOG_PREFIX, 'Removing ghost channel:', ch.topic);
        supabase.removeChannel(ch);
      }
    });
  } catch (err) {
    console.warn(REALTIME_LOG_PREFIX, 'Failed to cleanup ghost channels:', err);
  }
}

/**
 * 2 dakikadan eski sahipsiz lobileri temizler
 */
export async function cleanupStaleRooms() {
  try {
    const { data, error } = await supabase.rpc('cleanup_stale_rooms');
    if (error) throw error;
    console.info('[roomService] Stale rooms cleaned:', data);
    return data;
  } catch (err) {
    console.warn('[roomService] Failed to cleanup stale rooms:', err);
    // Hata durumunda uygulama akışını engelleme
    return null;
  }
}

const REALTIME_STABLE_STATUSES = new Set(['SUBSCRIBED', 'SUBSCRIBING', 'JOINED']);

/** Realtime kopması / yeniden bağlanma — REST fallback gerekir */
export function shouldFallbackSyncOnRealtimeStatus(status) {
  return (
    status === 'CHANNEL_ERROR' ||
    status === 'CLOSED' ||
    status === 'TIMED_OUT' ||
    status === 'RECONNECT_SCHEDULED'
  );
}

function shouldForceRealtimeReconnect(status) {
  return !REALTIME_STABLE_STATUSES.has(status);
}

function sortPlayersBySeat(players) {
  return [...players].sort(
    (a, b) => (a.seat_number ?? 99) - (b.seat_number ?? 99)
  );
}

function isUsablePlayerRow(row) {
  return Boolean(row?.id && row?.room_id);
}

function isUsableRoomRow(row) {
  return Boolean(row?.id);
}

/**
 * postgres_changes payload'ından oyuncu listesini günceller.
 * @returns {object[] | null} güncellenmiş liste veya fallback gerekirse null
 */
function mergePlayerFromRealtimePayload(playersCache, payload) {
  if (playersCache == null) return null;

  const eventType = payload?.eventType ?? payload?.event;

  if (eventType === 'DELETE') {
    const removedId = payload.old?.id;
    if (!removedId) return null;
    return playersCache.filter((p) => p.id !== removedId);
  }

  const newRow = payload?.new;
  if (!isUsablePlayerRow(newRow)) return null;

  const idx = playersCache.findIndex((p) => p.id === newRow.id);
  if (idx >= 0) {
    const next = [...playersCache];
    next[idx] = { ...next[idx], ...newRow };
    return next;
  }

  return [...playersCache, newRow];
}

/**
 * postgres_changes payload'ından oda kaydını günceller.
 * Realtime payload'ında questions dizisi olmadığı için mevcut soruları korur.
 * @returns {object | null}
 */
function mergeRoomFromRealtimePayload(roomCache, payload) {
  const newRow = payload?.new;
  if (!isUsableRoomRow(newRow)) return null;

  if (!roomCache) return newRow;

  // Realtime payload'ında questions dizisi yoksa, mevcut soruları koru
  const hasQuestions = newRow.questions && Array.isArray(newRow.questions) && newRow.questions.length > 0;

  return {
    ...roomCache,
    ...newRow,
    // Eğer Realtime payload'ında sorular yoksa, mevcut soruları koru
    ...(hasQuestions ? {} : { questions: roomCache.questions }),
  };
}

/**
 * Realtime beklemeden oda + oyuncu state'ini doğrudan veritabanından çeker.
 * @param {string} roomId
 * @param {string | null} [userId]
 */
export async function fetchRoomStateDirectly(roomId, userId = null) {
  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  if (roomError) throw roomError;

  const players = await getRoomPlayers(roomId);
  let myPlayer = null;

  if (userId) {
    myPlayer =
      players.find((p) => p.user_id === userId) ??
      (await getMyRoomPlayer(roomId, userId));
  }

  return { room, players, myPlayer };
}

/**
 * Realtime: room_players ve rooms değişikliklerini dinler.
 * CHANNEL_ERROR / CLOSED durumunda otomatik yeniden bağlanır.
 * @param {string} roomId
 * @param {{
 *   onPlayersChange: (players: object[]) => void;
 *   onRoomChange?: (room: object) => void;
 *   onRoomDeleted?: () => void;
 *   onRoomClosed?: () => void;
 *   onBenBilirimReveal?: (payload: object) => void;
 *   onThrowTomato?: (payload: object) => void;
 *   onChannelStatus?: (status: string, meta?: { attempt?: number; error?: unknown }) => void;
 *   initialPlayers?: object[] | null;
 *   initialRoom?: object | null;
 * }} handlers
 * @returns {{
 *   unsubscribe: () => void;
 *   forceReconnect: () => void;
 *   syncFromDatabase: () => Promise<void>;
 *   sendBroadcast: (event: string, payload?: Record<string, unknown>) => Promise<void>;
 * }}
 */
export function subscribeToLobby(
  roomId,
  {
    onPlayersChange,
    onRoomChange,
    onRoomDeleted,
    onRoomClosed,
    onBenBilirimReveal,
    onThrowTomato,
    onChannelStatus,
    initialPlayers = null,
    initialRoom = null,
  }
) {
  let disposed = false;
  let channel = null;
  let reconnectTimer = null;
  let reconnectAttempt = 0;
  /** @type {object[] | null} */
  let playersCache =
    Array.isArray(initialPlayers) && initialPlayers.length > 0
      ? sortPlayersBySeat([...initialPlayers])
      : null;
  /** @type {object | null} */
  let roomCache = initialRoom && isUsableRoomRow(initialRoom) ? { ...initialRoom } : null;

  function logStatus(status, meta = {}) {
    if (import.meta.env.DEV) {
      console.info(REALTIME_LOG_PREFIX, roomId, status, meta);
    }
    onChannelStatus?.(status, meta);
  }

  async function refreshPlayers() {
    try {
      const players = await getRoomPlayers(roomId);
      playersCache = players;
      onPlayersChange(players);
    } catch (err) {
      console.error('Oyuncu listesi yenilenemedi:', err);
    }
  }

  async function refreshRoom() {
    if (!onRoomChange) return;
    try {
      const room = await getRoomById(roomId);
      roomCache = room;
      onRoomChange(room);
    } catch (err) {
      console.error('Oda bilgisi yenilenemedi:', err);
    }
  }

  function handleRoomPlayersChange(payload) {
    const merged = mergePlayerFromRealtimePayload(playersCache, payload);
    if (merged == null) {
      refreshPlayers();
      return;
    }
    playersCache = sortPlayersBySeat(merged);
    onPlayersChange(playersCache);
  }

  function handleRoomUpdate(payload) {
    if (!onRoomChange) return;
    const merged = mergeRoomFromRealtimePayload(roomCache, payload);
    if (merged == null) {
      refreshRoom();
      return;
    }
    roomCache = merged;
    onRoomChange(roomCache);
  }

  async function forceRefreshAll() {
    await Promise.all([
      refreshPlayers(),
      onRoomChange ? refreshRoom() : Promise.resolve(),
    ]);
  }

  async function refreshAll() {
    const tasks = [];
    if (playersCache == null) {
      tasks.push(refreshPlayers());
    }
    if (onRoomChange && roomCache == null) {
      tasks.push(refreshRoom());
    }
    if (tasks.length === 0) return;
    await Promise.all(tasks);
  }

  function clearReconnectTimer() {
    if (reconnectTimer != null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  function teardownChannel() {
    if (!channel) return;
    try {
      supabase.removeChannel(channel);
    } catch (err) {
      console.warn(REALTIME_LOG_PREFIX, 'removeChannel:', err);
    }
    channel = null;
  }

  function scheduleReconnect(reason, delayMs = FORCE_RECONNECT_DELAY_MS) {
    if (disposed) return;

    reconnectAttempt += 1;
    const delay = Math.min(delayMs, FORCE_RECONNECT_DELAY_MS);

    logStatus('RECONNECT_SCHEDULED', { attempt: reconnectAttempt, reason, delay });

    forceRefreshAll().catch(() => {});

    clearReconnectTimer();
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (!disposed) {
        attachChannel(true);
      }
    }, delay);
  }

  function forceReconnect() {
    if (disposed) return;
    reconnectAttempt = 0;
    clearReconnectTimer();
    teardownChannel();
    scheduleReconnect('force_reconnect', 0);
  }

  function attachChannel(isReconnect = false) {
    if (disposed) return;

    teardownChannel();
    clearReconnectTimer();

    const channelName = `room:${roomId}`;

    // Force cleanup: Remove any existing channel with the same name to prevent singleton reuse
    const allChannels = supabase.getChannels();
    const existingChannel = allChannels.find((ch) => ch.topic === `realtime:${channelName}`);
    if (existingChannel) {
      console.warn(REALTIME_LOG_PREFIX, 'Existing channel found, force removing:', channelName);
      try {
        supabase.removeChannel(existingChannel);
      } catch (err) {
        console.warn(REALTIME_LOG_PREFIX, 'Failed to remove existing channel:', err);
      }
    }

    const nextChannel = supabase.channel(channelName, {
      config: { broadcast: { self: false } },
    });

    nextChannel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'room_players',
        filter: `room_id=eq.${roomId}`,
      },
      (payload) => {
        handleRoomPlayersChange(payload);
      }
    );

    if (onRoomChange) {
      nextChannel.on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          handleRoomUpdate(payload);
        }
      );
    }

    if (onRoomDeleted) {
      nextChannel.on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${roomId}`,
        },
        () => {
          onRoomDeleted();
        }
      );
    }

    if (onRoomClosed) {
      nextChannel.on('broadcast', { event: ROOM_CLOSED_BROADCAST_EVENT }, () => {
        onRoomClosed();
      });
    }

    if (onBenBilirimReveal) {
      nextChannel.on('broadcast', { event: BEN_BILIRIM_ROUND_REVEAL_EVENT }, ({ payload }) => {
        if (payload) onBenBilirimReveal(payload);
      });
    }

    if (onThrowTomato) {
      nextChannel.on('broadcast', { event: THROW_TOMATO_EVENT }, ({ payload }) => {
        if (payload) onThrowTomato(payload);
      });
    }

    nextChannel.subscribe((status, err) => {
      if (disposed) return;

      logStatus(status, { attempt: reconnectAttempt, error: err ?? undefined });

      if (status === 'SUBSCRIBED') {
        reconnectAttempt = 0;
        refreshAll();
        return;
      }

      if (shouldForceRealtimeReconnect(status)) {
        scheduleReconnect(status, FORCE_RECONNECT_DELAY_MS);
        return;
      }

      if (isReconnect && status === 'SUBSCRIBING') {
        forceRefreshAll().catch(() => {});
      }
    });

    channel = nextChannel;
  }

  attachChannel(false);

  return {
    unsubscribe: () => {
      disposed = true;
      clearReconnectTimer();
      teardownChannel();
    },
    forceReconnect,
    syncFromDatabase: forceRefreshAll,
    /**
     * @param {string} event
     * @param {Record<string, unknown>} [payload]
     */
    async sendBroadcast(event, payload = {}) {
      if (!channel || disposed) return;
      try {
        await channel.send({
          type: 'broadcast',
          event,
          payload: { roomId, ...payload },
        });
      } catch (err) {
        console.warn('[realtime:lobby] broadcast gönderilemedi:', err);
      }
    },
    get channel() {
      return channel;
    },
  };
}

/**
 * Oyuncu olarak odaya katılır (RPC; yoksa RLS + insert yedek yolu).
 * @param {string} roomId
 * @param {string} displayName
 */
async function joinRoomAsPlayer(roomId, displayName, avatarUrl, userId) {
  const { data, error } = await supabase.rpc('join_room_as_player', {
    p_avatar_url: avatarUrl || null, p_display_name: displayName, p_room_id: roomId,
  });
  if (error) throw error;
  if (!data?.id || data.user_id !== userId) throw new Error(t('Oturum değişti. Lobiye tekrar katılın.', 'Your session changed. Rejoin the lobby.'));
  const me = await getMyRoomPlayer(roomId, userId);
  if (!me) throw new Error(t('Lobi üyeliği doğrulanamadı.', 'Could not verify lobby membership.'));
  return me;
}

/**
 * Koltuk numarasına göre oyuncu haritası (1–6).
 * @param {object[]} players
 * @returns {Map<number, object>}
 */
export function mapPlayersToSeats(players) {
  const seated = players.filter(
    (p) => p.seat_number != null && p.role !== 'spectator'
  );

  return new Map(seated.map((p) => [p.seat_number, p]));
}

/**
 * @param {object[]} players
 */
export function getSeatedPlayerCount(players) {
  return players.filter(
    (p) => p.seat_number != null && ['host', 'player'].includes(p.role)
  ).length;
}

/**
 * Domates fırlatır (RPC).
 * @param {string} senderPlayerId room_players.id (fırlatan)
 * @param {string} targetPlayerId room_players.id (hedef)
 */
export async function throwTomato(senderPlayerId, targetPlayerId) {
  const { data, error } = await supabase.rpc('throw_tomato', {
    p_sender_player_id: senderPlayerId,
    p_target_player_id: targetPlayerId,
  });

  if (error) throw error;
  return data;
}

/**
 * Domates debuff'ını temizler (4 sn sonra hedef oyuncu çağırır).
 * @param {string} roomPlayerId
 */
export async function clearTomatoDebuff(roomPlayerId) {
  const { data, error } = await supabase.rpc('clear_tomato_debuff', {
    p_room_player_id: roomPlayerId,
  });

  if (error) throw error;
  return data;
}

/**
 * Ben Bilirim tur sonuçlarını ana oda kanalı üzerinden broadcast eder.
 * @param {string} roomId
 * @param {object} payload
 * @param {object} channel - Mevcut lobby kanalı (zorunlu)
 */
export async function broadcastBenBilirimReveal(roomId, payload, channel) {
  if (!channel) {
    console.warn('[roomService] Ben Bilirim reveal broadcast gönderilemedi: Kanal yok');
    return;
  }

  try {
    channel.send({
      type: 'broadcast',
      event: BEN_BILIRIM_ROUND_REVEAL_EVENT,
      payload,
    });
  } catch (err) {
    console.warn('[roomService] Ben Bilirim reveal broadcast gönderilemedi:', err);
    throw err;
  }
}

/**
 * Domates fırlatma olayını ana oda kanalı üzerinden broadcast eder.
 * @param {string} roomId
 * @param {{ senderPlayerId: string; targetPlayerId: string; senderUserId: string; targetUserId: string }} payload
 * @param {object} channel - Mevcut lobby kanalı (zorunlu)
 */
export async function broadcastThrowTomato(roomId, payload, channel) {
  if (!channel) {
    console.warn('[roomService] Domates fırlatma broadcast gönderilemedi: Kanal yok');
    return;
  }

  try {
    channel.send({
      type: 'broadcast',
      event: THROW_TOMATO_EVENT,
      payload,
    });
  } catch (err) {
    console.warn('[roomService] Domates fırlatma broadcast gönderilemedi:', err);
    throw err;
  }
}
