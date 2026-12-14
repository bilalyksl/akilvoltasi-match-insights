import { useCallback, useEffect, useRef } from 'react';
import { fetchRoomStateDirectly } from '../services/roomService';
const LOADING_STUCK_MS = 5000;
const SYNC_DEBOUNCE_MS = 400;

/**
 * Realtime kopsa bile REST ile oda state'ini senkron tutar.
 * realtimeHealthy=true (SUBSCRIBED) iken oyun içi geçişlerde gereksiz fetch atılmaz.
 * @param {{
 *   roomId: string | undefined;
 *   userId: string | undefined;
 *   loading: boolean;
 *   room: object | null;
 *   enabled?: boolean;
 *   realtimeHealthy?: boolean;
 *   onSync: (state: { room: object; players: object[]; myPlayer: object | null }, reason: string) => void;
 * }} options
 */
export function useRoomStateRecovery({
  roomId,
  userId,
  loading,
  room,
  enabled = true,
  realtimeHealthy = false,
  onSync,
}) {
  const loadingStartedAtRef = useRef(null);
  const lastTransitionKeyRef = useRef(null);
  const syncInFlightRef = useRef(false);
  const debounceTimerRef = useRef(null);
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const runDirectSync = useCallback(
    async (reason) => {
      if (!enabled || !roomId || syncInFlightRef.current) return;

      syncInFlightRef.current = true;
      try {
        const state = await fetchRoomStateDirectly(roomId, userId ?? null);
        onSyncRef.current?.(state, reason);
      } catch (err) {
        console.warn('[room-recovery] fetchRoomStateDirectly:', reason, err);
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [enabled, roomId, userId]
  );

  const scheduleDirectSync = useCallback(
    (reason) => {
      if (realtimeHealthy) {
        return;
      }

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        runDirectSync(reason);
      }, SYNC_DEBOUNCE_MS);
    },
    [runDirectSync, realtimeHealthy]
  );

  const prevRealtimeHealthyRef = useRef(realtimeHealthy);

  useEffect(() => {
    const wasHealthy = prevRealtimeHealthyRef.current;
    prevRealtimeHealthyRef.current = realtimeHealthy;

    if (wasHealthy && !realtimeHealthy && enabled && roomId) {
      runDirectSync('realtime_lost');
    }
  }, [realtimeHealthy, enabled, roomId, runDirectSync]);

  useEffect(() => {
    if (!enabled) return undefined;

    if (loading) {
      if (loadingStartedAtRef.current == null) {
        loadingStartedAtRef.current = Date.now();
      }

      const watchdog = window.setInterval(() => {
        if (realtimeHealthy) return;
        const started = loadingStartedAtRef.current;
        if (started != null && Date.now() - started >= LOADING_STUCK_MS) {
          scheduleDirectSync('loading_stuck_5s');
        }
      }, 1000);

      return () => {
        clearInterval(watchdog);
      };
    }

    loadingStartedAtRef.current = null;
    return undefined;
  }, [loading, enabled, scheduleDirectSync, realtimeHealthy]);

  useEffect(() => {
    if (!enabled || !room) return;

    const transitionKey = [
      room.status,
      room.current_question_index,
      room.current_question_id,
      room.ben_bilirim_phase,
      room.current_turn_index,
      room.buzzer_active,
      (room.selected_letters ?? []).join(','),
    ].join('|');

    if (
      lastTransitionKeyRef.current != null &&
      lastTransitionKeyRef.current !== transitionKey
    ) {
      scheduleDirectSync('room_transition');
    }

    lastTransitionKeyRef.current = transitionKey;
  }, [room, enabled, scheduleDirectSync]);

  useEffect(
    () => () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    },
    []
  );

  return { syncNow: runDirectSync };
}
